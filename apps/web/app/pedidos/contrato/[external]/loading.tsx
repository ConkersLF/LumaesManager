export default function LoadingPedidoContratoDetalle() {
  return (
    <div
      className="orders-scope min-h-screen w-full px-3.5 py-4 sm:px-5 lg:px-7 xl:px-8"
      aria-busy="true"
    >
      <p className="sr-only">Cargando detalle de pedido...</p>
      <div className="h-9 w-40 animate-pulse rounded-[7px] bg-[var(--bg-subtle)] motion-reduce:animate-none" />
      <div className="mt-3 h-8 w-56 animate-pulse rounded bg-[var(--bg-subtle)] motion-reduce:animate-none" />
      <div className="mt-2 h-4 w-80 max-w-full animate-pulse rounded bg-[var(--bg-subtle)] motion-reduce:animate-none" />
      <div className="mt-3 h-12 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] motion-reduce:animate-none" />
      <div className="mt-4 h-36 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] motion-reduce:animate-none" />
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="h-56 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] motion-reduce:animate-none" />
        <div className="h-56 animate-pulse rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] motion-reduce:animate-none" />
      </div>
    </div>
  );
}
