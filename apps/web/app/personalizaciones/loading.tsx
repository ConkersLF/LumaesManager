export default function LoadingPersonalizaciones() {
  return (
    <div
      className="orders-scope min-h-screen w-full px-3.5 py-4 sm:px-5 lg:px-7 xl:px-8"
      aria-busy="true"
    >
      <p className="sr-only">Cargando bandeja de personalizaciones...</p>

      <div className="h-10 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />

      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="h-7 w-56 max-w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
        </div>
        <div className="h-9 w-36 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]" />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((card) => (
          <div
            key={card}
            className="flex h-[88px] flex-col justify-between rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
          >
            <div className="h-3 w-20 animate-pulse rounded bg-[var(--bg-subtle)]" />
            <span className="text-xl font-bold text-[var(--text-secondary)]" aria-hidden="true">
              —
            </span>
          </div>
        ))}
      </div>

      <div className="mt-3 h-20 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />

      <div className="mt-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="h-10 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]" />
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
