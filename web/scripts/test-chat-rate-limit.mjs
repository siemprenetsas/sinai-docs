/**
 * Prueba el límite de peticiones de /api/chat.
 *
 *   node scripts/test-chat-rate-limit.mjs                   70 peticiones al local
 *   node scripts/test-chat-rate-limit.mjs --total 80        otra cantidad
 *   node scripts/test-chat-rate-limit.mjs --limite 60       límite esperado por minuto
 *   node scripts/test-chat-rate-limit.mjs --url https://…   otro sitio (exige --confirmar)
 *
 * Envía el saludo «hola», que el servidor contesta sin llamar al modelo:
 * la prueba no consume AI Gateway.
 */
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    url: { type: 'string', default: 'http://localhost:3070' },
    total: { type: 'string', default: '70' },
    limite: { type: 'string', default: '60' },
    simultaneas: { type: 'string', default: '10' },
    confirmar: { type: 'boolean', default: false },
  },
});

const readNumber = (name, max) => {
  const number = Number(values[name]);
  if (!Number.isInteger(number) || number < 1 || number > max) {
    console.error(`--${name} debe ser un número entero entre 1 y ${max}.`);
    process.exit(2);
  }
  return number;
};

const total = readNumber('total', 200);
const limit = readNumber('limite', 200);
const concurrency = readNumber('simultaneas', 20);
const endpoint = new URL('/api/chat', values.url);
const isLocal = ['localhost', '127.0.0.1'].includes(endpoint.hostname);

if (!isLocal && !values.confirmar) {
  console.error(
    `${endpoint.hostname} no es el local. Si el límite funciona, su IP quedará bloqueada en el chat por un momento,\n`
    + 'junto con quienes compartan la misma conexión. Para continuar, agregue --confirmar.',
  );
  process.exit(2);
}

async function send(number, timeout = 30_000) {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        messages: [{ id: `prueba-${number}`, role: 'user', parts: [{ type: 'text', text: 'hola' }] }],
      }),
      signal: AbortSignal.timeout(timeout),
    });
    await response.text();
    return { number, status: response.status, retryAfter: response.headers.get('retry-after') };
  } catch (error) {
    return { number, status: 0, error: error.cause?.code ?? error.name };
  }
}

console.log(`Enviando ${total} peticiones a ${endpoint} (límite esperado: ${limit} por minuto)…\n`);

// La primera va sola: en local, Next compila la ruta con esa petición.
const results = [await send(1, 180_000)];
if (results[0].status === 0) {
  console.error(`No hay respuesta de ${endpoint.origin} (${results[0].error}). ¿Está encendido el servidor?`);
  process.exit(2);
}

const startedAt = performance.now();
let next = 2;
await Promise.all(Array.from({ length: concurrency }, async () => {
  while (next <= total) results.push(await send(next++));
}));
const seconds = (performance.now() - startedAt) / 1000;

const accepted = results.filter(({ status }) => status === 200).length;
const blocked = results.filter(({ status }) => status === 429);
const failed = results.filter(({ status }) => status !== 200 && status !== 429);

console.log(`Duración:    ${seconds.toFixed(1)} s`);
console.log(`Aceptadas:   ${accepted}`);
console.log(`Bloqueadas:  ${blocked.length} (código 429)`);
if (blocked[0]?.retryAfter) console.log(`Reintentar:  en ${blocked[0].retryAfter} s`);
if (failed.length > 0) {
  const codes = [...new Set(failed.map(({ status, error }) => error ?? status))].join(', ');
  console.log(`Con error:   ${failed.length} (${codes})`);
}
console.log('');

if (failed.length > 0) {
  console.log('RESULTADO: no concluyente, hubo peticiones con error.');
  process.exitCode = 2;
} else if (seconds >= 60) {
  console.log('RESULTADO: no concluyente, tardó más de un minuto. Suba --simultaneas.');
  process.exitCode = 2;
} else if (total <= limit) {
  console.log(`RESULTADO: no concluyente, envíe más de ${limit} peticiones con --total.`);
  process.exitCode = 2;
} else if (blocked.length === 0) {
  console.log('RESULTADO: el límite NO está funcionando, pasaron todas.');
  process.exitCode = 1;
} else if (accepted === limit) {
  console.log(`RESULTADO: correcto, pasaron ${limit} y se bloquearon las demás.`);
} else {
  console.log(
    `RESULTADO: hay bloqueo, pero pasaron ${accepted} y se esperaban ${limit}.\n`
    + 'Si ya había usado el chat o corrido esta prueba hace poco, espere dos minutos y repita.',
  );
  process.exitCode = 1;
}
