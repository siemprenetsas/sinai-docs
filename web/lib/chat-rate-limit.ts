import { createHmac } from 'node:crypto';
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

/**
 * Límite de peticiones del Asistente SINAI por IP, con contadores en Upstash Redis.
 *
 * Se activa solo si existen UPSTASH_REDIS_REST_URL y UPSTASH_REDIS_REST_TOKEN.
 * CHAT_RATE_LIMIT_PER_MINUTE y CHAT_RATE_LIMIT_PER_DAY ajustan los límites; en
 * Vercel, el cambio se aplica al volver a desplegar.
 * Muchas instituciones salen a internet con una sola IP: un límite bajo
 * bloquearía a todos sus usuarios.
 *
 * Privacidad: solo se guarda un número asociado a un código derivado de la IP.
 * El contador por minuto vence en unos 2 minutos y el diario, en 24 horas.
 */
const REQUESTS_PER_MINUTE = readLimit('CHAT_RATE_LIMIT_PER_MINUTE', 60);
const REQUESTS_PER_DAY = readLimit('CHAT_RATE_LIMIT_PER_DAY', 2000);

/** Si Redis tarda más, la petición continúa sin límite. */
const REDIS_TIMEOUT_MS = 1000;

const BLOCKED_MESSAGES = {
  minute: 'Se recibieron muchas preguntas desde su conexión. Espere un minuto e inténtelo de nuevo.',
  day: 'Se alcanzó el límite diario de preguntas desde su conexión. Inténtelo más tarde o comuníquese con el soporte de SINAI.',
};

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;
const limiters = createLimiters();

/** Un valor ausente o inválido usa el predeterminado: un error de escritura no debe bloquear el chat. */
function readLimit(name: string, defaultValue: number): number {
  const value = process.env[name]?.trim();
  if (!value) return defaultValue;

  const limit = Number(value);
  if (Number.isSafeInteger(limit) && limit > 0) return limit;

  console.warn(`[chat] ${name} no es un número entero positivo: se usa ${defaultValue}.`);
  return defaultValue;
}

function createLimiters() {
  if (!url || !token) {
    console.warn('[chat] Límite de peticiones desactivado: faltan UPSTASH_REDIS_REST_URL o UPSTASH_REDIS_REST_TOKEN.');
    return null;
  }

  // Cada entorno lleva su propio conteo: las pruebas locales no afectan a producción.
  const prefix = `chat:${process.env.VERCEL_ENV ?? 'development'}`;
  // Sin reintentos: si Redis falla, responder importa más que contar.
  const redis = new Redis({ url, token, retry: false, enableTelemetry: false });
  const options = { redis, timeout: REDIS_TIMEOUT_MS, analytics: false };

  return {
    minute: new Ratelimit({
      ...options,
      prefix: `${prefix}:minuto`,
      limiter: Ratelimit.slidingWindow(REQUESTS_PER_MINUTE, '1 m'),
    }),
    day: new Ratelimit({
      ...options,
      prefix: `${prefix}:dia`,
      limiter: Ratelimit.fixedWindow(REQUESTS_PER_DAY, '1 d'),
    }),
  };
}

/** Devuelve la respuesta 429 si la IP superó el límite, o null si puede continuar. */
export async function checkChatRateLimit(req: Request): Promise<Response | null> {
  if (!limiters) return null;

  try {
    const id = getClientId(req);
    for (const period of ['minute', 'day'] as const) {
      const { success, reset, reason } = await limiters[period].limit(id);
      if (reason === 'timeout') console.warn('[chat] Redis no respondió a tiempo: petición sin límite.');
      if (success) continue;

      const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
      return new Response(BLOCKED_MESSAGES[period], {
        status: 429,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Retry-After': String(retryAfter),
        },
      });
    }
  } catch (error) {
    console.error('[chat] No se pudo comprobar el límite de peticiones:', error);
  }

  return null;
}

/** Código de la IP. Vercel sobrescribe estas cabeceras: el cliente no puede falsificarlas. */
function getClientId(req: Request): string {
  const ip = req.headers.get('x-real-ip')
    ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? 'desconocida';
  return createHmac('sha256', token ?? '').update(ip).digest('hex').slice(0, 32);
}
