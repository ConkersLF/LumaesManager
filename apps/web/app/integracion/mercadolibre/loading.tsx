export default function LoadingIntegracionMercadoLibre() {
  return (
    <div
      className="orders-scope min-h-screen w-full px-3.5 py-4 sm:px-5 lg:px-7 xl:px-8"
      aria-busy="true"
    >
      <p className="sr-only">Cargando integración Mercado Libre...</p>

      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="h-7 w-64 max-w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
        </div>
        <div className="h-6 w-32 animate-pulse rounded bg-[var(--bg-subtle)]" />
      </div>

      <div className="mt-3 h-10 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />

      <div className="mt-3 h-36 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />

      <div className="mt-3 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <div className="h-56 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
        <div className="h-56 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
      </div>

      <div className="mt-3 h-64 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
    </div>
  );
}
