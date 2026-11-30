import type { Context } from '@opentelemetry/api';
import type { ReadableSpan, Span, SpanProcessor } from '@opentelemetry/sdk-trace-base';

/**
 * Observabilidad del asistente con Langfuse Cloud.
 *
 * Se activa solo si existen LANGFUSE_PUBLIC_KEY y LANGFUSE_SECRET_KEY.
 * LANGFUSE_BASE_URL elige la región (https://cloud.langfuse.com para la UE,
 * https://us.cloud.langfuse.com para EE. UU.).
 *
 * Privacidad: antes de exportar cada span se enmascaran correos, teléfonos y
 * números de documento en los textos (preguntas, respuestas, prompts y
 * resultados de herramientas). La única identificación que se envía es la de
 * la institución educativa que consulta, nunca la del usuario.
 */

const state = globalThis as typeof globalThis & {
  __sinaiLangfuse?: { processor: SpanProcessor };
};

export function isLangfuseEnabled(): boolean {
  return Boolean(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY);
}

/**
 * Registra el exportador de Langfuse y la integración con el AI SDK.
 * Se llama una vez desde instrumentation.ts al arrancar el servidor.
 */
export async function registerLangfuse(): Promise<void> {
  if (!isLangfuseEnabled() || state.__sinaiLangfuse) return;

  const [{ LangfuseSpanProcessor }, { NodeTracerProvider }, { registerTelemetry }, { LangfuseVercelAiSdkIntegration }] =
    await Promise.all([
      import('@langfuse/otel'),
      import('@opentelemetry/sdk-trace-node'),
      import('ai'),
      import('@langfuse/vercel-ai-sdk'),
    ]);

  const processor = new MaskingSpanProcessor(
    new LangfuseSpanProcessor({
      // En Vercel la función se congela al terminar: se exporta cada span sin
      // esperar un lote y se fuerza el envío con flushLangfuse().
      exportMode: 'immediate',
      environment: process.env.LANGFUSE_TRACING_ENVIRONMENT ?? process.env.VERCEL_ENV ?? 'development',
      release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7),
    }),
  );

  new NodeTracerProvider({ spanProcessors: [processor] }).register();
  registerTelemetry(new LangfuseVercelAiSdkIntegration());
  state.__sinaiLangfuse = { processor };
}

/** Envía los spans pendientes. Usar en after() al final de cada petición. */
export async function flushLangfuse(): Promise<void> {
  try {
    await state.__sinaiLangfuse?.processor.forceFlush();
  } catch (error) {
    console.error('[langfuse] No se pudieron enviar las trazas:', error);
  }
}

const emailPattern = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;
// 6 o más dígitos seguidos, con espacios, puntos o guiones opcionales:
// cédulas, tarjetas de identidad, NUIP, teléfonos y celulares.
const longNumberPattern = /(?<![\p{L}\p{N}])\+?\d(?:[ .-]?\d){5,}(?![\p{L}\p{N}])/gu;

/** Reemplaza datos personales identificables en un texto. */
export function maskPersonalData(text: string): string {
  return text
    .replace(emailPattern, '[correo]')
    .replace(longNumberPattern, '[número]');
}

// Solo se enmascaran atributos con contenido escrito por el usuario o derivado
// de él (preguntas, respuestas, prompts, argumentos y resultados de
// herramientas). Ids, fechas y métricas se dejan intactos.
const contentAttributes = new Set([
  'langfuse.observation.input',
  'langfuse.observation.output',
  'langfuse.trace.input',
  'langfuse.trace.output',
  'ai.prompt',
  'ai.prompt.messages',
  'ai.request.text',
  'ai.response.text',
  'ai.response.reasoning',
  'ai.response.object',
  'ai.response.toolCalls',
  'ai.toolCall.args',
  'ai.toolCall.result',
  'gen_ai.input.messages',
  'gen_ai.output.messages',
  'gen_ai.tool.call.arguments',
  'gen_ai.tool.call.result',
]);

/**
 * Envuelve el procesador de Langfuse para enmascarar el contenido de todos
 * los spans, incluidos los atributos ai.* y gen_ai.* del AI SDK, que la opción
 * `mask` de LangfuseSpanProcessor no cubre.
 */
class MaskingSpanProcessor implements SpanProcessor {
  constructor(private readonly inner: SpanProcessor) {}

  onStart(span: Span, parentContext: Context): void {
    this.inner.onStart(span, parentContext);
  }

  onEnd(span: ReadableSpan): void {
    const attributes = span.attributes as Record<string, unknown>;

    for (const [key, value] of Object.entries(attributes)) {
      if (!contentAttributes.has(key)) continue;

      if (typeof value === 'string') {
        attributes[key] = maskPersonalData(value);
      } else if (Array.isArray(value)) {
        attributes[key] = value.map((item) => (typeof item === 'string' ? maskPersonalData(item) : item));
      }
    }

    this.inner.onEnd(span);
  }

  forceFlush(): Promise<void> {
    return this.inner.forceFlush();
  }

  shutdown(): Promise<void> {
    return this.inner.shutdown();
  }
}
