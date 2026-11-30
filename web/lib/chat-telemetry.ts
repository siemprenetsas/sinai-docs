import { isLangfuseEnabled, maskPersonalData } from '@/lib/langfuse';
import type { DocsRole } from '@/lib/docs-search';

/** Institución educativa desde la que se consulta (chat embebido en SINAI). */
export interface ChatInstitution {
  id: string;
  name?: string;
  municipality?: string;
  department?: string;
}

/** Datos que el cliente envía en el body de /api/chat solo para la traza. */
export interface ChatTelemetryBody {
  sessionId?: string;
  source?: 'docs' | 'embed';
  institution?: ChatInstitution;
  /** Rol del usuario en SINAI (p. ej. "Rector", "Coordinador", "Docente"). */
  userRole?: string;
}

export type ChatOutcome =
  | 'respondida'
  | 'sin_guias'
  | 'fuera_de_ambito'
  | 'saludo'
  | 'no_disponible';

export interface ChatTrace {
  /** Registra las guías que devolvió la herramienta `search`. */
  addGuides(guides: { title: string; url: string }[]): void;
  /** Marca que hubo que generar la respuesta por segunda vez. */
  markRetry(): void;
  /** Cierra la traza con la respuesta enviada al usuario. */
  finish(answer: string, outcome: ChatOutcome, error?: unknown): void;
}

interface ChatTraceContext {
  telemetry: ChatTelemetryBody;
  question: string;
  role: DocsRole | null;
  location: string | null;
  model: string;
}

const outOfScopePrefix = 'Lo siento, solo puedo atender consultas relacionadas';

const noopTrace: ChatTrace = {
  addGuides() {},
  markRetry() {},
  finish() {},
};

/** Valida lo que llega del cliente: nada de esto se usa para responder. */
export function readTelemetryBody(body: unknown): ChatTelemetryBody {
  if (!body || typeof body !== 'object') return {};
  const raw = body as Record<string, unknown>;

  const sessionId = typeof raw.sessionId === 'string' && /^[\w-]{8,64}$/.test(raw.sessionId)
    ? raw.sessionId
    : undefined;
  const source = raw.source === 'embed' ? 'embed' : 'docs';

  return {
    sessionId,
    source,
    institution: readInstitution(raw.institution),
    userRole: readText(raw.userRole, 80),
  };
}

export function readInstitution(value: unknown): ChatInstitution | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as Record<string, unknown>;
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!/^[\w-]{1,40}$/.test(id)) return undefined;

  const institution: ChatInstitution = { id };
  const name = readText(raw.name, 150);
  // WEBSINAI usa "Municipio no definido" / "Departamento no definido" cuando falta el dato.
  const municipality = withoutPlaceholder(readText(raw.municipality, 80));
  const department = withoutPlaceholder(readText(raw.department, 80));
  if (name) institution.name = name;
  if (municipality) institution.municipality = municipality;
  if (department) institution.department = department;
  return institution;
}

function withoutPlaceholder(text: string | undefined): string | undefined {
  return text && !/no definid[oa]$/i.test(text) ? text : undefined;
}

/** Texto corto de una sola línea, sin caracteres de control. */
export function readText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
  return text || undefined;
}

/** Clasifica una respuesta del asistente para poder filtrarla en Langfuse. */
export function getChatOutcome(answer: string, guideCount: number): ChatOutcome {
  if (answer.replace(/^[«"“\s]+/, '').startsWith(outOfScopePrefix)) return 'fuera_de_ambito';
  return guideCount === 0 ? 'sin_guias' : 'respondida';
}

/**
 * Ejecuta `fn` dentro de una traza de Langfuse. La traza agrupa la pregunta,
 * los pasos del modelo, las búsquedas y la respuesta. Sin credenciales de
 * Langfuse se ejecuta `fn` sin trazar.
 */
export async function withChatTrace<T>(
  context: ChatTraceContext,
  fn: (trace: ChatTrace) => Promise<T>,
): Promise<T> {
  if (!isLangfuseEnabled()) return fn(noopTrace);

  const { propagateAttributes, startActiveObservation } = await import('@langfuse/tracing');
  const { telemetry, role, location } = context;
  const institution = telemetry.institution;

  return propagateAttributes(
    {
      traceName: 'asistente-sinai',
      sessionId: telemetry.sessionId,
      // La IE hace de "usuario" en Langfuse: así la vista Users agrupa
      // consumo, costo y conversaciones por institución sin datos personales.
      userId: institution ? formatInstitution(institution) : undefined,
      tags: [
        'sinai-docs',
        telemetry.source === 'embed' ? 'embebido' : 'sitio-ayuda',
        ...(role ? [role] : []),
      ],
      // Campos acordados para el seguimiento: IE, municipio, departamento y rol.
      metadata: {
        ...(institution && { ie_id: institution.id }),
        ...(institution?.name && { ie_nombre: institution.name }),
        ...(institution?.municipality && { municipio: institution.municipality }),
        ...(institution?.department && { departamento: institution.department }),
        ...(telemetry.userRole && { rol_usuario: telemetry.userRole }),
        ...(role && { perfil: role }),
        origen: telemetry.source ?? 'docs',
        ...(location && { pagina: location.slice(0, 190) }),
      },
    },
    () => startActiveObservation('consulta', async (span) => {
      const guides = new Map<string, string>();
      let retried = false;

      span.update({
        input: maskPersonalData(context.question),
        metadata: { modelo: context.model },
      });

      return fn({
        addGuides(found) {
          for (const guide of found) guides.set(guide.url, guide.title);
        },
        markRetry() {
          retried = true;
        },
        finish(answer, outcome, error) {
          span.update({
            output: maskPersonalData(answer),
            metadata: {
              resultado: outcome,
              reintento: retried,
              guias: [...guides].map(([url, title]) => ({ title, url })),
            },
            ...(outcome === 'no_disponible' && {
              level: 'ERROR' as const,
              statusMessage: error instanceof Error ? error.message : String(error ?? 'Sin respuesta'),
            }),
            ...((outcome === 'sin_guias' || outcome === 'fuera_de_ambito') && {
              level: 'WARNING' as const,
              statusMessage: outcome === 'sin_guias' ? 'Sin guías pertinentes' : 'Consulta fuera de ámbito',
            }),
          });
        },
      });
    }),
  );
}

function formatInstitution(institution: ChatInstitution): string {
  const label = institution.name ? `I-${institution.id} · ${institution.name}` : `I-${institution.id}`;
  return label.slice(0, 200);
}
