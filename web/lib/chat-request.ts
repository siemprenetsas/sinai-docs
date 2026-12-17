import type { ChatUIMessage } from '@/components/ai/search';
import { MAX_QUESTION_LENGTH } from '@/lib/chat-limits';

const MAX_BODY_LENGTH = 500_000;
const MAX_MESSAGES = 10;
const MAX_ANSWER_LENGTH = 20_000;
const MAX_LOCATION_LENGTH = 200;

type ChatRequest =
  | { ok: true; body: Record<string, unknown>; messages: ChatUIMessage[] }
  | { ok: false; response: Response };

/**
 * Lee la petición del chat sin confiar en el navegador: conserva solo el texto
 * de los mensajes de usuario y asistente. Descarta los mensajes de sistema, las
 * llamadas a herramientas y las ubicaciones que no son una ruta.
 */
export async function readChatRequest(req: Request): Promise<ChatRequest> {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY_LENGTH) {
    return reject(413, 'La conversación es demasiado larga. Límpiela e inténtelo de nuevo.');
  }

  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_LENGTH) {
      return reject(413, 'La conversación es demasiado larga. Límpiela e inténtelo de nuevo.');
    }
    body = JSON.parse(text);
  } catch {
    return reject(400, 'La petición no es válida.');
  }

  if (!isRecord(body) || !Array.isArray(body.messages)) {
    return reject(400, 'La petición no es válida.');
  }

  const messages = body.messages
    .slice(-MAX_MESSAGES)
    .map(readMessage)
    .filter((message) => message !== null);
  // La conversación que recibe el modelo debe empezar con una pregunta.
  while (messages[0]?.role === 'assistant') messages.shift();

  const last = messages.at(-1);
  if (last?.role !== 'user') return reject(400, 'La petición no es válida.');
  if (getText(last).length > MAX_QUESTION_LENGTH) {
    return reject(413, `La pregunta supera los ${MAX_QUESTION_LENGTH} caracteres. Resúmala e inténtelo de nuevo.`);
  }

  return { ok: true, body, messages };
}

function readMessage(value: unknown, index: number): ChatUIMessage | null {
  if (!isRecord(value) || !Array.isArray(value.parts)) return null;
  const { role } = value;
  if (role !== 'user' && role !== 'assistant') return null;

  const parts: ChatUIMessage['parts'] = [];
  let text = '';
  for (const part of value.parts) {
    if (!isRecord(part)) continue;
    if (part.type === 'text' && typeof part.text === 'string') {
      text += (text ? '\n' : '') + part.text;
    } else if (part.type === 'data-client' && role === 'user' && isRecord(part.data)) {
      const location = readLocation(part.data.location);
      if (location) parts.push({ type: 'data-client', data: { location } });
    }
  }

  if (!text.trim()) return null;
  if (role === 'assistant') text = text.slice(0, MAX_ANSWER_LENGTH);
  parts.push({ type: 'text', text });

  const id = typeof value.id === 'string' ? value.id.slice(0, 64) : `mensaje-${index}`;
  return { id, role, parts };
}

/** Deja solo la ruta: la ubicación se incluye en las instrucciones del modelo. */
function readLocation(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const { pathname } = new URL(value, 'https://sinai.invalid');
    return pathname.length <= MAX_LOCATION_LENGTH && /^\/[\w\-.~%/]*$/.test(pathname) ? pathname : null;
  } catch {
    return null;
  }
}

function getText(message: ChatUIMessage): string {
  return message.parts.map((part) => (part.type === 'text' ? part.text : '')).join('');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function reject(status: number, message: string): ChatRequest {
  return {
    ok: false,
    response: new Response(message, {
      status,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    }),
  };
}
