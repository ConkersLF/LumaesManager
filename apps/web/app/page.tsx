import type { Readiness } from '@lumaes/contracts';
export const dynamic = 'force-dynamic';
export default async function StatusPage() {
  let ready: Readiness | undefined;
  try {
    const response = await fetch('http://api:3001/health/ready', {
      cache: 'no-store',
      signal: AbortSignal.timeout(3500),
    });
    if (response.ok) ready = (await response.json()) as Readiness;
  } catch {
    /* Mostrar el estado degradado mientras se recupera la API. */
  }
  const online = ready?.status === 'ready';
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <header>
        <p className="text-sm font-semibold text-teal-800">
          Estado del sistema
        </p>
        <h1 className="mt-2 text-4xl font-semibold">Lumaes Manager</h1>
      </header>
      <section
        aria-label="Disponibilidad"
        className="mt-8 rounded-xl border border-stone-300 bg-white p-6"
      >
        <h2 className="text-xl font-medium">
          {online ? 'Sistema disponible' : 'Disponibilidad limitada'}
        </h2>
        <dl className="mt-5 grid grid-cols-2 gap-3">
          <dt>Backend</dt>
          <dd>{online ? 'Conectado' : 'Sin respuesta disponible'}</dd>
          <dt>Ambiente</dt>
          <dd>{ready?.environment ?? process.env.APP_ENV}</dd>
          <dt>Versión</dt>
          <dd>{ready?.version ?? '0.1.0'}</dd>
        </dl>
      </section>
    </main>
  );
}
