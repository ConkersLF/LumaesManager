export default function LoadingProductos() {
  return (
    <div
      className="orders-scope min-h-screen w-full px-3.5 py-4 sm:px-5 lg:px-7 xl:px-8"
      aria-busy="true"
    >
      <p className="sr-only">Cargando productos y reglas...</p>

      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="h-7 w-64 max-w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
        </div>
        <div className="h-6 w-32 animate-pulse rounded bg-[var(--bg-subtle)]" />
      </div>

      <div className="mt-3 h-10 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />

      <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4 xl:gap-3">
        {[1, 2, 3, 4].map((card) => (
          <div
            key={card}
            className="flex h-[64px] flex-col justify-between rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 md:h-[84px] lg:h-[92px]"
          >
            <div className="h-3 w-24 animate-pulse rounded bg-[var(--bg-subtle)]" />
            <span className="text-xl font-bold text-[var(--text-secondary)]" aria-hidden="true">
              —
            </span>
          </div>
        ))}
      </div>

      <div className="mt-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="h-5 w-48 animate-pulse rounded bg-[var(--bg-subtle)]" />
          <div className="h-10 w-32 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]" />
        </div>
        <div className="mt-3 h-10 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]" />
        <div className="mt-3 space-y-2">
          {[1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="h-14 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
