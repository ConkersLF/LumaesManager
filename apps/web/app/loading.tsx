export default function LoadingEstadoSistema() {
  return (
    <div
      className="orders-scope min-h-screen w-full px-3.5 py-4 sm:px-5 lg:px-7 xl:px-8"
      aria-busy="true"
    >
      <p className="sr-only">Cargando estado del sistema...</p>

      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="h-7 w-52 animate-pulse rounded bg-[var(--bg-subtle)]" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
        </div>
        <div className="h-6 w-32 animate-pulse rounded bg-[var(--bg-subtle)]" />
      </div>

      <div className="mt-3 h-10 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />

      <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4 xl:gap-3">
        {[1, 2, 3, 4].map((card) => (
          <div
            key={card}
            className="h-[64px] animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] md:h-[84px] lg:h-[92px]"
          />
        ))}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,2.05fr)_minmax(280px,1fr)] xl:gap-4">
        <div className="space-y-2.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="h-5 w-44 animate-pulse rounded bg-[var(--bg-subtle)]" />
          {[1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-14 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]"
            />
          ))}
        </div>

        <div className="space-y-3">
          <div className="h-36 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
          <div className="h-11 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
        </div>
      </div>
    </div>
  );
}
