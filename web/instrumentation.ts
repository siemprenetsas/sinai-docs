export async function register() {
  // Langfuse usa APIs de Node.js; el runtime edge no lo necesita.
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  const { registerLangfuse } = await import('./lib/langfuse');
  await registerLangfuse();
}
