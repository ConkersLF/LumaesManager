export default function LoadingPersonalizacionEditor() {
  return (
    <div
      className="orders-scope min-h-screen w-full px-3.5 py-4 sm:px-5 lg:px-7 xl:px-8"
      aria-busy="true"
    >
      <p className="sr-only">Cargando editor de instrucciones...</p>

      <div className="h-10 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="h-4 w-56 animate-pulse rounded bg-[var(--bg-subtle)]" />
          <div className="h-7 w-72 max-w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
        </div>
        <div className="h-10 w-40 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]" />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        {[1, 2, 3, 4, 5].map((card) => (
          <div
            key={card}
            className="flex h-[96px] flex-col justify-between rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
          >
            <div className="h-3 w-24 animate-pulse rounded bg-[var(--bg-subtle)]" />
            <span className="text-xl font-bold text-[var(--text-secondary)]" aria-hidden="true">
              —
            </span>
          </div>
        ))}
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-[0.75fr_1.45fr] 2xl:grid-cols-[0.76fr_1.6fr_0.85fr]">
        <div className="h-80 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
        <div className="h-96 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
        <div className="h-72 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
      </div>
    </div>
  );
}
