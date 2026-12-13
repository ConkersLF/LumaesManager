export default function LoadingPedidos() {
  return (
    <div
      className="orders-scope min-h-screen w-full px-3.5 py-4 sm:px-5 lg:px-7 xl:px-8"
      aria-busy="true"
    >
      <p className="sr-only">Cargando pedidos...</p>
      <div className="hidden h-4 w-32 animate-pulse rounded bg-[var(--bg-subtle)] md:block" />
      <div className="mt-2 h-8 w-44 animate-pulse rounded bg-[var(--bg-subtle)] md:mt-4" />
      <div className="mt-2 h-4 w-80 max-w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
      <div className="mt-4 flex gap-2">
        <div className="h-10 w-36 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]" />
        <div className="h-10 w-28 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]" />
      </div>
      <div className="mt-3 h-12 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
      <div className="mt-4 space-y-2.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="h-11 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]" />
        {[1, 2, 3, 4, 5].map((row) => (
          <div
            key={row}
            className="h-12 animate-pulse rounded-[7px] bg-[var(--bg-subtle)]"
          />
        ))}
      </div>
    </div>
  );
}
