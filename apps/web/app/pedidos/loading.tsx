export default function LoadingPedidos() {
  return (
    <div
      className="orders-scope min-h-screen w-full px-3.5 py-4 sm:px-5 lg:px-7 xl:px-8"
      aria-busy="true"
    >
      <div className="hidden h-4 w-32 animate-pulse rounded bg-[var(--bg-subtle)] md:block" />
      <div className="mt-2 h-8 w-56 animate-pulse rounded bg-[var(--bg-subtle)] md:mt-4" />
      <div className="mt-2 h-4 w-72 max-w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
      <div className="mt-4 grid grid-cols-6 gap-2 md:grid-cols-3 lg:mt-6 lg:grid-cols-5 lg:gap-3">
        {[1, 2, 3, 4, 5].map((card, idx) => (
          <div
            key={card}
            className={`h-[64px] animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:h-[86px] ${
              idx < 3 ? 'col-span-2 md:col-span-1' : 'col-span-3 md:col-span-1'
            }`}
          />
        ))}
      </div>
      <div className="mt-4 h-11 animate-pulse rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
      <div className="mt-4 space-y-2.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        {[1, 2, 3, 4, 5].map((row) => (
          <div
            key={row}
            className="h-14 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]"
          />
        ))}
      </div>
    </div>
  );
}
