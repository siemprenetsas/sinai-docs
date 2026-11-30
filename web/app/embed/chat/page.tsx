import type { Metadata } from 'next';
import { readInstitution, readText } from '@/lib/chat-telemetry';
import { EmbedChat } from './embed-chat';

export const metadata: Metadata = {
  title: 'Asistente SINAI',
  robots: { index: false, follow: false },
};

const roles = ['administrativo', 'docente', 'estudiante'] as const;
type Role = (typeof roles)[number];

type Param = string | string[] | undefined;

/**
 * Chat del asistente a pantalla completa para incrustar en un iframe
 * (por ejemplo desde WEBSINAI). Parámetros opcionales:
 * - rol=administrativo|docente|estudiante: perfil con el que el asistente
 *   elige las guías, sin preguntar el rol.
 * Solo para el seguimiento en Langfuse (no llegan al modelo):
 * - ie=<IdInstitucion>  ie_nombre=<NombreInstitucion>
 * - municipio=<NombreMunicipio>  departamento=<NombreDepartamento>
 * - rol_usuario=<rol del usuario en SINAI, p. ej. Rector>
 * Sin `ie` no se registran los datos de la institución.
 */
export default async function EmbedChatPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, Param>>;
}) {
  const params = await searchParams;
  const rol = first(params.rol);
  const role = roles.find((r) => r === rol) as Role | undefined;

  const userContext = {
    institution: readInstitution({
      id: first(params.ie),
      name: first(params.ie_nombre),
      municipality: first(params.municipio),
      department: first(params.departamento),
    }),
    userRole: readText(first(params.rol_usuario), 80),
  };

  return <EmbedChat role={role} userContext={userContext} />;
}

function first(value: Param): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
