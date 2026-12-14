'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { SaleDetail } from '@lumaes/contracts';
import type { CatalogClientError } from '../lib/catalog-contract';
import {
  fetchAdminSaleDetail,
  formatContractCancellationText,
  formatContractDetailMoney,
  formatDecimalAmountString,
  getContractLineClassificationPresentation,
  getContractLineQualityPresentation,
  getContractLogisticsStatusPresentation,
  getContractOrderStatusPresentation,
  getContractSinglePaymentPresentation,
  sanitizeDisplayToken,
  type ContractSaleDetail,
  type ContractSalesError,
} from '../lib/contract-sales';
import { formatMexicoDateTime } from '../lib/format';
import { ContractOrderPersonalizationPanel } from './ContractOrderPersonalizationPanel';
import { CompactTag } from './StatusBadges';

type ContractOrderDetailTab = 'general' | 'personalization';

function mapPersonalizationSecurityError(err: CatalogClientError): ContractSalesError {
  return {
    kind:
      err.kind === 'unauthenticated'
        ? 'unauthenticated'
        : err.kind === 'forbidden'
          ? 'forbidden'
          : 'contract_error',
    statusCode: err.statusCode,
    code: null,
    message: err.message,
    clearStaleData: true,
    needsLogin: err.needsLogin,
  };
}

function detailErrorHeading(err: ContractSalesError): string {
  switch (err.kind) {
    case 'unauthenticated':
      return 'Sesión administrativa expirada';
    case 'forbidden':
      return 'Acceso denegado';
    case 'not_found':
      return err.code === 'route'
        ? 'Ruta de detalle no disponible'
        : 'Orden no disponible';
    case 'parameters':
      return 'Identificador de orden inválido';
    case 'timeout':
      return 'Tiempo de espera agotado';
    case 'contract_error':
      return 'Respuesta de contrato no verificable';
    case 'method_not_allowed':
      return 'Operación no admitida';
    default:
      return 'No se pudo consultar el detalle';
  }
}

export function ContractOrderDetailClient({
  external,
  backHref,
  initialTab = 'general',
}: {
  external: string;
  backHref: string;
  initialTab?: ContractOrderDetailTab;
}) {
  const [detail, setDetail] = useState<SaleDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorState, setErrorState] = useState<ContractSalesError | null>(null);
  const [activeTab, setActiveTab] = useState<ContractOrderDetailTab>(initialTab);
  const [personalizationRefreshSignal, setPersonalizationRefreshSignal] = useState<number>(0);
  const [personalizationLoading, setPersonalizationLoading] = useState<boolean>(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'manual'>('idle');
  const [announcement, setAnnouncement] = useState<string>('');

  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef<number>(0);
  const errorHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const generalTabRef = useRef<HTMLButtonElement | null>(null);
  const personalizationTabRef = useRef<HTMLButtonElement | null>(null);
  const prevExternalRef = useRef<string>(external);
  const prevInitialTabRef = useRef<ContractOrderDetailTab>(initialTab);

  const loadDetail = useCallback(async (targetExternal: string, userInitiated = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++reqSeqRef.current;

    setIsLoading(true);
    setErrorState(null);
    if (!userInitiated) {
      setDetail(null);
    }

    const result = await fetchAdminSaleDetail(targetExternal, controller.signal);
    if (seq !== reqSeqRef.current) return;

    if (!result.ok) {
      if ('aborted' in result) return;
      setIsLoading(false);
      setPersonalizationLoading(false);
      setDetail(null);
      setErrorState(result.error);
      setAnnouncement(result.error.message);
      window.requestAnimationFrame(() => {
        errorHeadingRef.current?.focus();
      });
      return;
    }

    setErrorState(null);
    setDetail(result.data);
    setIsLoading(false);
    setAnnouncement(`Detalle de la orden ${result.data.order.external} cargado.`);
  }, []);

  useEffect(() => {
    setCopyStatus('idle');
    setPersonalizationLoading(false);
    setPersonalizationRefreshSignal(0);
    if (prevExternalRef.current !== external) {
      prevExternalRef.current = external;
      setActiveTab(initialTab);
    } else if (prevInitialTabRef.current !== initialTab) {
      prevInitialTabRef.current = initialTab;
      setActiveTab(initialTab);
    }
    void loadDetail(external, false);
    return () => {
      abortRef.current?.abort();
    };
  }, [external, initialTab, loadDetail]);

  const handlePersonalizationSecurityError = useCallback((err: CatalogClientError) => {
    abortRef.current?.abort();
    reqSeqRef.current += 1;
    setIsLoading(false);
    setPersonalizationLoading(false);
    setDetail(null);
    setErrorState(mapPersonalizationSecurityError(err));
    setAnnouncement(err.message);
    window.requestAnimationFrame(() => {
      errorHeadingRef.current?.focus();
    });
  }, []);

  function selectTab(nextTab: ContractOrderDetailTab) {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    try {
      const currentUrl = new URL(window.location.href);
      if (nextTab === 'personalization') {
        currentUrl.searchParams.set('vista', 'personalizacion');
      } else {
        currentUrl.searchParams.delete('vista');
      }
      window.history.replaceState(null, '', `${currentUrl.pathname}${currentUrl.search}`);
    } catch {
      /* Entorno sin History API */
    }
    setAnnouncement(
      nextTab === 'personalization'
        ? 'Pestaña Personalización e historial seleccionada.'
        : 'Pestaña Información general seleccionada.',
    );
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    let target: ContractOrderDetailTab = activeTab;
    if (e.key === 'Home') {
      target = 'general';
    } else if (e.key === 'End') {
      target = 'personalization';
    } else {
      target = activeTab === 'general' ? 'personalization' : 'general';
    }
    selectTab(target);
    window.requestAnimationFrame(() => {
      if (target === 'general') {
        generalTabRef.current?.focus();
      } else {
        personalizationTabRef.current?.focus();
      }
    });
  }

  async function handleCopyId(idValue: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(idValue);
        setCopyStatus('copied');
        setAnnouncement(`Identificador ${idValue} copiado.`);
        window.setTimeout(() => {
          setCopyStatus((prev) => (prev === 'copied' ? 'idle' : prev));
        }, 1600);
        return;
      }
    } catch {
      /* Respaldo manual sin portapapeles */
    }
    setCopyStatus('manual');
    setAnnouncement(`Selecciona y copia manualmente el identificador ${idValue}.`);
  }

  const order: ContractSaleDetail | null = detail?.order ?? null;

  return (
    <div className="space-y-3 md:space-y-4">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Barra superior: Volver + migas de pan + estado de ambiente */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={backHref}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)] sm:min-h-[38px] sm:text-sm"
          >
            <span aria-hidden="true">←</span>
            <span>Volver a pedidos</span>
          </Link>

          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Operación / Pedidos / Detalle
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-[5px] bg-[var(--tag-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--tag-warning-ink)]">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
          <span>Testing · comercial deshabilitado</span>
        </span>
      </div>

      {/* Encabezado y botón de actualización */}
      <header className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h1 className="text-[24px] font-bold leading-tight tracking-[-0.025em] text-[var(--text-primary)] md:text-[28px] xl:text-[30px]">
            Detalle de pedido
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
            Consulta la orden, sus artículos, pagos, logística y el historial de personalización.
          </p>
        </div>

        <button
          type="button"
          disabled={isLoading || (activeTab === 'personalization' && personalizationLoading)}
          onClick={() => {
            void loadDetail(external, true);
            setPersonalizationRefreshSignal((prev) => prev + 1);
          }}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors motion-reduce:transition-none hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[40px] sm:text-sm"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`h-3.5 w-3.5 shrink-0 ${
              isLoading || (activeTab === 'personalization' && personalizationLoading)
                ? 'animate-spin motion-reduce:animate-none'
                : ''
            }`}
          >
            <path d="M13.5 8a5.5 5.5 0 1 1-1.35-3.61" />
            <path d="M13.5 2.5v2.6h-2.6" />
          </svg>
          <span>
            {isLoading || (activeTab === 'personalization' && personalizationLoading)
              ? 'Actualizando…'
              : 'Actualizar consulta'}
          </span>
        </button>
      </header>

      {/* Banda permanente de solo lectura y naturaleza ficticia */}
      <section
        aria-label="Advertencia de contrato de prueba"
        className="flex flex-col gap-1.5 rounded-[9px] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--lumaes-orange)] bg-[var(--bg-surface)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4"
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <CompactTag label="Solo lectura" tone="warning" showDot />
          <strong className="font-semibold text-[var(--text-primary)]">
            Contrato de prueba
          </strong>
          <span className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            Testing
          </span>
          <span className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            Comercial deshabilitado
          </span>
        </div>

        <p className="text-[11px] text-[var(--text-secondary)] sm:text-xs">
          Proyección sintética local · sin acciones comerciales
        </p>
      </section>

      {/* Estados de carga, error o detalle */}
      {isLoading && !order ? (
        <section
          aria-busy="true"
          aria-label="Cargando detalle de orden"
          className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <p className="text-xs font-medium text-[var(--text-secondary)] sm:text-sm">
            Consultando la proyección local de la orden{' '}
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              {external}
            </span>
            …
          </p>
          <div className="h-24 animate-pulse rounded-[7px] bg-[var(--bg-subtle)] motion-reduce:animate-none" />
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <div className="h-48 animate-pulse rounded-[7px] bg-[var(--bg-subtle)] motion-reduce:animate-none" />
            <div className="h-48 animate-pulse rounded-[7px] bg-[var(--bg-subtle)] motion-reduce:animate-none" />
          </div>
        </section>
      ) : errorState ? (
        <section
          role="alert"
          className="space-y-3 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center sm:p-8"
        >
          <div className="flex justify-center">
            <CompactTag label="Consulta no disponible" tone="warning" showDot />
          </div>
          <h2
            ref={errorHeadingRef}
            tabIndex={-1}
            className="mx-auto w-fit rounded px-2 py-0.5 text-lg font-bold text-[var(--text-primary)] outline-none"
          >
            {detailErrorHeading(errorState)}
          </h2>
          <p className="mx-auto max-w-xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            {errorState.message}
          </p>

          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            {errorState.needsLogin ? (
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] sm:text-sm"
              >
                Ir a iniciar sesión
              </Link>
            ) : (
              <>
                <Link
                  href={backHref}
                  className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:text-sm"
                >
                  Volver a pedidos
                </Link>
                {errorState.kind === 'unavailable' ||
                errorState.kind === 'timeout' ||
                errorState.kind === 'network' ||
                errorState.kind === 'contract_error' ? (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void loadDetail(external, true)}
                    className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:text-sm"
                  >
                    {isLoading ? 'Consultando…' : 'Reintentar consulta'}
                  </button>
                ) : null}
              </>
            )}
          </div>
        </section>
      ) : order ? (
        <OrderDetailBody
          order={order}
          copyStatus={copyStatus}
          activeTab={activeTab}
          personalizationRefreshSignal={personalizationRefreshSignal}
          generalTabRef={generalTabRef}
          personalizationTabRef={personalizationTabRef}
          onSelectTab={selectTab}
          onTabKeyDown={handleTabKeyDown}
          onPersonalizationSecurityError={handlePersonalizationSecurityError}
          onPersonalizationLoadingChange={setPersonalizationLoading}
          onCopyId={() => void handleCopyId(order.external)}
        />
      ) : null}
    </div>
  );
}

function OrderDetailBody({
  order,
  copyStatus,
  activeTab,
  personalizationRefreshSignal,
  generalTabRef,
  personalizationTabRef,
  onSelectTab,
  onTabKeyDown,
  onPersonalizationSecurityError,
  onPersonalizationLoadingChange,
  onCopyId,
}: {
  order: ContractSaleDetail;
  copyStatus: 'idle' | 'copied' | 'manual';
  activeTab: ContractOrderDetailTab;
  personalizationRefreshSignal: number;
  generalTabRef: React.RefObject<HTMLButtonElement | null>;
  personalizationTabRef: React.RefObject<HTMLButtonElement | null>;
  onSelectTab: (tab: ContractOrderDetailTab) => void;
  onTabKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
  onPersonalizationSecurityError: (err: CatalogClientError) => void;
  onPersonalizationLoadingChange: (loading: boolean) => void;
  onCopyId: () => void;
}) {
  const orderStatusMeta = getContractOrderStatusPresentation(order.status);
  const orderQualityMeta = getContractLineQualityPresentation(order.quality);
  const orderTotalMoney = formatContractDetailMoney(order.total, order.currency);
  const orderPaidMoney = formatContractDetailMoney(order.paid, order.currency);
  const logisticsStatus = order.logistics
    ? getContractLogisticsStatusPresentation(order.logistics.status)
    : null;

  const linePlural = order.lineCount === 1 ? 'línea' : 'líneas';
  const paymentPlural = order.payments.length === 1 ? 'registrado' : 'registrados';

  return (
    <div className="space-y-3 md:space-y-4">
      {/* Sección A: Información general / Resumen */}
      <section
        aria-label="Información general de la orden"
        className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-[11px] font-semibold tracking-[0.06em] text-[var(--text-secondary)]">
              IDENTIFICADOR DE ORDEN
            </p>
            <p
              data-testid="detail-order-external"
              className="select-all break-all font-mono text-lg font-bold tabular-nums tracking-[-0.02em] text-[var(--text-primary)] sm:text-2xl"
            >
              {order.external}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <CompactTag
                label={orderStatusMeta.label}
                tone={orderStatusMeta.tone}
                showDot
                wrap={orderStatusMeta.isUnknown}
              />
              {orderStatusMeta.isUnknown ? (
                <span className="text-[11px] text-[var(--text-secondary)]">
                  Estado no reconocido
                </span>
              ) : null}
              <CompactTag label={orderQualityMeta.label} tone={orderQualityMeta.tone} wrap />
              <CompactTag
                label={order.reconcile ? 'Por revisar' : 'Sin revisión'}
                tone={order.reconcile ? 'warning' : 'neutral'}
                showDot
              />
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <button
              type="button"
              onClick={onCopyId}
              className="inline-flex min-h-[44px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[38px]"
            >
              {copyStatus === 'copied'
                ? 'Copiado'
                : copyStatus === 'manual'
                  ? 'Selecciona el ID'
                  : 'Copiar ID'}
            </button>
            {copyStatus === 'manual' ? (
              <span className="text-[11px] text-[var(--text-secondary)]">
                Portapapeles no disponible; usa selección manual.
              </span>
            ) : null}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3.5 border-t border-[var(--border-subtle)] pt-3.5 sm:grid-cols-3 lg:grid-cols-5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Importe de orden
            </p>
            <strong className="mt-0.5 block break-words font-mono text-base font-bold tabular-nums text-[var(--text-primary)] sm:text-lg">
              {orderTotalMoney.inlineText}
            </strong>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Importe registrado, no liquidación
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Líneas / unidades
            </p>
            <strong className="mt-0.5 block font-mono text-base font-bold tabular-nums text-[var(--text-primary)] sm:text-lg">
              {order.lineCount} /{' '}
              {order.units !== null ? formatDecimalAmountString(order.units) : 'No disponible'}
            </strong>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Unidades adquiridas
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Pagos registrados
            </p>
            <strong className="mt-0.5 block font-mono text-base font-bold tabular-nums text-[var(--text-primary)] sm:text-lg">
              {order.payments.length}
            </strong>
            <span className="text-[11px] text-[var(--text-secondary)]">
              {order.payments.length > 0
                ? 'Consultar pagos individuales'
                : 'Sin registros de pago'}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[var(--text-secondary)]">Paquete</p>
            <strong className="mt-0.5 block break-all font-mono text-base font-bold tabular-nums text-[var(--text-primary)] sm:text-lg">
              {order.pack ?? 'Sin referencia'}
            </strong>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Puede agrupar otras órdenes
            </span>
          </div>

          <div className="min-w-0 col-span-2 sm:col-span-1">
            <p className="text-[11px] font-semibold text-[var(--text-secondary)]">Envío</p>
            <strong className="mt-0.5 block break-all font-mono text-base font-bold tabular-nums text-[var(--text-primary)] sm:text-lg">
              {order.shipment ?? 'Sin referencia'}
            </strong>
            <div className="mt-0.5">
              {logisticsStatus ? (
                <CompactTag
                  label={logisticsStatus.label}
                  tone={logisticsStatus.tone}
                  showDot
                  wrap={logisticsStatus.isUnknown}
                />
              ) : (
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {order.shipment ? 'Sin proyección logística' : 'Sin referencia registrada'}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Navegación secundaria de vistas (Información general v08 por defecto / Personalización e historial v13) */}
      <div
        role="tablist"
        aria-label="Vistas de detalle de orden"
        onKeyDown={onTabKeyDown}
        className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-px"
      >
        <button
          ref={generalTabRef}
          id="order-detail-tab-general"
          type="button"
          role="tab"
          aria-selected={activeTab === 'general'}
          aria-controls="order-detail-panel-general"
          tabIndex={activeTab === 'general' ? 0 : -1}
          onClick={() => onSelectTab('general')}
          className={`min-h-[44px] rounded-t-[7px] border-b-[3px] px-3.5 py-2 text-xs font-semibold transition-colors sm:min-h-[40px] sm:text-sm ${
            activeTab === 'general'
              ? 'border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
              : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Información general
        </button>

        <button
          ref={personalizationTabRef}
          id="order-detail-tab-personalization"
          type="button"
          role="tab"
          aria-selected={activeTab === 'personalization'}
          aria-controls="order-detail-panel-personalization"
          tabIndex={activeTab === 'personalization' ? 0 : -1}
          onClick={() => onSelectTab('personalization')}
          className={`min-h-[44px] rounded-t-[7px] border-b-[3px] px-3.5 py-2 text-xs font-semibold transition-colors sm:min-h-[40px] sm:text-sm ${
            activeTab === 'personalization'
              ? 'border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
              : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Personalización e historial
        </button>
      </div>

      {/* Pestaña 1: Información general v08 */}
      <div
        id="order-detail-panel-general"
        role="tabpanel"
        aria-labelledby="order-detail-tab-general"
        hidden={activeTab !== 'general'}
      >
        {/* Rejilla de 2 columnas en escritorio y 1 columna en tableta/móvil */}
        <div className="grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        {/* Columna izquierda: Productos y variantes + Integridad + Marcas temporales */}
        <div className="min-w-0 space-y-3 md:space-y-4">
          {/* Sección B: Productos y variantes */}
          <section
            aria-label="Productos y variantes"
            className="overflow-hidden rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                  Productos y variantes
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Una fila por línea activa · clasificación registrada
                </p>
              </div>
              <CompactTag label={`${order.lineCount} ${linePlural}`} tone="neutral" />
            </header>

            {order.lines.length === 0 ? (
              <div className="p-4 text-xs text-[var(--text-secondary)] sm:p-5 sm:text-sm">
                No hay líneas disponibles en la proyección. No implica ausencia de artículos adquiridos.
              </div>
            ) : (
              <>
                <div className="hidden md:block">
                  <table className="w-full table-fixed border-collapse text-left text-[13px]">
                    <colgroup>
                      <col className="w-[38%]" />
                      <col className="w-[14%]" />
                      <col className="w-[22%]" />
                      <col className="w-[26%]" />
                    </colgroup>
                    <thead>
                      <tr className="bg-[var(--bg-elevated)] text-[11px] font-semibold tracking-[0.02em] text-[var(--text-secondary)]">
                        <th className="px-4 py-2.5 sm:px-5">SKU / publicación</th>
                        <th className="px-3 py-2.5">Cantidad</th>
                        <th className="px-3 py-2.5">Precio unitario</th>
                        <th className="px-4 py-2.5 sm:px-5">Personalización / calidad</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {order.lines.map((line, index) => {
                        const clsMeta = getContractLineClassificationPresentation(
                          line.classification,
                        );
                        const qtyStr = formatDecimalAmountString(line.quantity);
                        const priceMoney = formatContractDetailMoney(
                          line.price,
                          line.currency,
                        );
                        const qMeta = getContractLineQualityPresentation(line.quality);

                        return (
                          <tr
                            key={`${line.item}-${line.variation ?? 'none'}-${index}`}
                            className="align-top"
                          >
                            <td className="break-words [overflow-wrap:anywhere] px-4 py-3 sm:px-5">
                              <div className="font-bold text-[var(--accent-text)]">
                                {line.sku ?? line.item}
                              </div>
                              <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                                Publicación {line.item} ·{' '}
                                {line.variation !== null
                                  ? `Variante ${line.variation}`
                                  : 'Variante no disponible'}
                              </div>
                              {line.sku === null ? (
                                <div className="mt-0.5 text-[11px] text-[var(--alert-warning-text)]">
                                  SKU no disponible
                                </div>
                              ) : null}
                            </td>

                            <td className="px-3 py-3 font-mono font-bold tabular-nums text-[var(--text-primary)]">
                              {qtyStr}
                            </td>

                            <td className="break-words [overflow-wrap:anywhere] px-3 py-3 font-mono tabular-nums text-[var(--text-primary)]">
                              {priceMoney.inlineText}
                            </td>

                            <td className="px-4 py-3 sm:px-5">
                              <div className="flex flex-col items-start gap-1.5">
                                <CompactTag
                                  label={clsMeta.label}
                                  tone={clsMeta.tone}
                                  wrap
                                />
                                <CompactTag label={qMeta.label} tone={qMeta.tone} wrap />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Tarjetas de líneas en dispositivos pequeños */}
                <div className="divide-y divide-[var(--border-subtle)] md:hidden">
                  {order.lines.map((line, index) => {
                    const clsMeta = getContractLineClassificationPresentation(
                      line.classification,
                    );
                    const qtyStr = formatDecimalAmountString(line.quantity);
                    const priceMoney = formatContractDetailMoney(line.price, line.currency);
                    const qMeta = getContractLineQualityPresentation(line.quality);

                    return (
                      <article
                        key={`${line.item}-${line.variation ?? 'none'}-m-${index}`}
                        className="space-y-2 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <strong className="block break-words [overflow-wrap:anywhere] text-sm font-bold text-[var(--accent-text)]">
                              {line.sku ?? line.item}
                            </strong>
                            <p className="mt-0.5 break-words text-xs text-[var(--text-secondary)]">
                              Publicación {line.item} ·{' '}
                              {line.variation !== null
                                ? `Variante ${line.variation}`
                                : 'Variante no disponible'}
                            </p>
                            {line.sku === null ? (
                              <p className="mt-0.5 text-[11px] text-[var(--alert-warning-text)]">
                                SKU no disponible
                              </p>
                            ) : null}
                          </div>
                          <CompactTag label={clsMeta.label} tone={clsMeta.tone} wrap />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span>
                            Cantidad:{' '}
                            <strong className="font-mono font-bold tabular-nums text-[var(--text-primary)]">
                              {qtyStr}
                            </strong>
                          </span>
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">
                            {priceMoney.inlineText} / unidad
                          </span>
                        </div>

                        <div>
                          <CompactTag label={qMeta.label} tone={qMeta.tone} wrap />
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}

            <footer className="border-t border-[var(--border-subtle)] px-4 py-2.5 text-xs text-[var(--text-secondary)] sm:px-5">
              La cantidad no identifica piezas personalizadas. No hay nombres comerciales ni instrucciones de grabado disponibles.
            </footer>
          </section>

          {/* Sección E: Integridad y revisión */}
          <section
            aria-label="Integridad y revisión"
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                Integridad y revisión
              </h2>
              <CompactTag
                label={order.reconcile ? 'Por revisar' : 'Sin revisión'}
                tone={order.reconcile ? 'warning' : 'neutral'}
                showDot
              />
            </header>

            <div className="space-y-3 p-4 sm:p-5">
              <dl className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Calidad de la orden
                  </dt>
                  <dd className="mt-1">
                    <CompactTag
                      label={orderQualityMeta.label}
                      tone={orderQualityMeta.tone}
                      wrap
                    />
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Automatización
                  </dt>
                  <dd className="mt-1">
                    <CompactTag label="Deshabilitada" tone="neutral" />
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Motivos registrados
                  </dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {order.reasons.length > 0 ? (
                      order.reasons.map((reason, idx) => (
                        <CompactTag
                          key={`${reason}-${idx}`}
                          label={sanitizeDisplayToken(reason)}
                          tone="warning"
                          wrap
                        />
                      ))
                    ) : (
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        Sin motivos registrados
                      </span>
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Cancelación
                  </dt>
                  <dd className="mt-1 break-words [overflow-wrap:anywhere] text-xs font-semibold text-[var(--text-primary)]">
                    {formatContractCancellationText(order.cancellation)}
                  </dd>
                </div>
              </dl>

              {order.reconcile ? (
                <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                  La proyección requiere revisión. No implica una autorización para operar ni una acción sobre la venta.
                </div>
              ) : null}
            </div>
          </section>

          {/* Sección F: Marcas temporales */}
          <section
            aria-label="Marcas temporales"
            className="overflow-hidden rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                Marcas temporales
              </h2>
              <CompactTag label="CDMX" tone="neutral" />
            </header>

            <div className="p-4 sm:p-5">
              <dl className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Observada
                  </dt>
                  <dd className="mt-1 text-xs font-semibold text-[var(--text-primary)] sm:text-[13px]">
                    {formatMexicoDateTime(order.observed, 'No disponible')}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Sincronizada
                  </dt>
                  <dd className="mt-1 text-xs font-semibold text-[var(--text-primary)] sm:text-[13px]">
                    {formatMexicoDateTime(order.synced, 'No disponible')}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Actualización de origen
                  </dt>
                  <dd className="mt-1 text-xs font-semibold text-[var(--text-primary)] sm:text-[13px]">
                    {order.updated
                      ? formatMexicoDateTime(order.updated, 'No disponible')
                      : 'No disponible'}
                  </dd>
                </div>
              </dl>
            </div>

            <footer className="border-t border-[var(--border-subtle)] px-4 py-2.5 text-xs text-[var(--text-secondary)] sm:px-5">
              Estas marcas no corresponden necesariamente a la fecha de compra.
            </footer>
          </section>
        </div>

        {/* Columna derecha: Pagos + Paquete y logística */}
        <div className="min-w-0 space-y-3 md:space-y-4">
          {/* Sección C: Pagos */}
          <section
            aria-label="Pagos"
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                Pagos
              </h2>
              <CompactTag
                label={`${order.payments.length} ${paymentPlural}`}
                tone="neutral"
              />
            </header>

            <div className="space-y-3.5 p-4 sm:p-5">
              <dl className="grid grid-cols-2 gap-3">
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Importe pagado (orden)
                  </dt>
                  <dd className="mt-1 break-words font-mono text-xs font-semibold text-[var(--text-primary)] sm:text-[13px]">
                    {orderPaidMoney.inlineText}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Estado de orden
                  </dt>
                  <dd className="mt-1">
                    <CompactTag
                      label={orderStatusMeta.label}
                      tone={orderStatusMeta.tone}
                      showDot
                      wrap={orderStatusMeta.isUnknown}
                    />
                  </dd>
                </div>
              </dl>

              <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                Un pago aprobado no acredita por sí solo la liquidación total.
              </div>

              {order.payments.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  Sin registros de pago disponibles.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {order.payments.map((payment) => {
                    const pStatus = getContractSinglePaymentPresentation(payment);
                    const pAmount = formatContractDetailMoney(
                      payment.amount,
                      payment.currency,
                    );
                    const pPaid = formatContractDetailMoney(payment.paid, payment.currency);

                    return (
                      <article
                        key={payment.id}
                        className="space-y-2.5 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="font-mono text-xs font-bold text-[var(--text-primary)] sm:text-sm">
                            Pago #{payment.id}
                          </strong>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <CompactTag
                              label={pStatus.label}
                              tone={pStatus.tone}
                              showDot
                              wrap={pStatus.isUnknown}
                            />
                            {pStatus.isUnknown ? (
                              <span className="text-[11px] text-[var(--text-secondary)]">
                                Estado desconocido
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <div className="min-w-0">
                            <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                              Importe registrado
                            </dt>
                            <dd className="mt-0.5 break-words [overflow-wrap:anywhere] font-mono text-xs font-semibold text-[var(--text-primary)]">
                              {pAmount.inlineText}
                            </dd>
                          </div>

                          <div className="min-w-0">
                            <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                              Importe pagado
                            </dt>
                            <dd className="mt-0.5 break-words [overflow-wrap:anywhere] font-mono text-xs font-semibold text-[var(--text-primary)]">
                              {pPaid.inlineText}
                            </dd>
                          </div>

                          <div className="min-w-0">
                            <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                              Aprobación
                            </dt>
                            <dd className="mt-0.5 text-xs font-semibold text-[var(--text-primary)]">
                              {payment.approved
                                ? formatMexicoDateTime(payment.approved, 'No disponible')
                                : 'No disponible'}
                            </dd>
                          </div>

                          <div className="min-w-0">
                            <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                              Orden asociada
                            </dt>
                            <dd className="mt-0.5 break-all font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                              {payment.order}
                            </dd>
                          </div>
                        </dl>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Sección D: Paquete y logística */}
          <section
            aria-label="Paquete y logística"
            className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                Paquete y logística
              </h2>
              {logisticsStatus ? (
                <CompactTag
                  label={logisticsStatus.label}
                  tone={logisticsStatus.tone}
                  showDot
                  wrap={logisticsStatus.isUnknown}
                />
              ) : (
                <CompactTag
                  label={order.shipment ? 'Sin proyección' : 'Sin referencia'}
                  tone="neutral"
                />
              )}
            </header>

            <div className="space-y-3.5 p-4 sm:p-5">
              <dl className="grid grid-cols-2 gap-3">
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Paquete
                  </dt>
                  <dd className="mt-1 break-all font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)] sm:text-[13px]">
                    {order.pack ?? 'Sin referencia'}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Referencia de envío
                  </dt>
                  <dd className="mt-1 break-all font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)] sm:text-[13px]">
                    {order.shipment ?? 'Sin referencia'}
                  </dd>
                </div>

                {order.logistics ? (
                  <>
                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Envío proyectado
                      </dt>
                      <dd className="mt-1 break-all font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                        {order.logistics.external}
                      </dd>
                    </div>

                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Estado de envío
                      </dt>
                      <dd className="mt-1">
                        {logisticsStatus ? (
                          <CompactTag
                            label={logisticsStatus.label}
                            tone={logisticsStatus.tone}
                            showDot
                            wrap={logisticsStatus.isUnknown}
                          />
                        ) : null}
                      </dd>
                    </div>

                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Subestado
                      </dt>
                      <dd className="mt-1 break-words [overflow-wrap:anywhere] text-xs font-semibold text-[var(--text-primary)]">
                        {order.logistics.substatus
                          ? sanitizeDisplayToken(order.logistics.substatus)
                          : 'No disponible'}
                      </dd>
                    </div>

                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Modalidad
                      </dt>
                      <dd className="mt-1 break-words [overflow-wrap:anywhere] text-xs font-semibold text-[var(--text-primary)]">
                        {order.logistics.mode
                          ? sanitizeDisplayToken(order.logistics.mode)
                          : 'No disponible'}
                      </dd>
                    </div>

                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Tipo logístico
                      </dt>
                      <dd className="mt-1 break-words [overflow-wrap:anywhere] text-xs font-semibold text-[var(--text-primary)]">
                        {order.logistics.logisticType
                          ? sanitizeDisplayToken(order.logistics.logisticType)
                          : 'No disponible'}
                      </dd>
                    </div>

                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Revisión logística
                      </dt>
                      <dd className="mt-1 text-xs font-semibold text-[var(--text-primary)]">
                        {order.logistics.reconcile ? 'Por revisar' : 'Sin revisión'}
                      </dd>
                    </div>

                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Actualización de origen
                      </dt>
                      <dd className="mt-1 text-xs font-semibold text-[var(--text-primary)]">
                        {order.logistics.updated
                          ? formatMexicoDateTime(order.logistics.updated, 'No disponible')
                          : 'No disponible'}
                      </dd>
                    </div>

                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Observado (CDMX)
                      </dt>
                      <dd className="mt-1 text-xs font-semibold text-[var(--text-primary)]">
                        {formatMexicoDateTime(order.logistics.observed, 'No disponible')}
                      </dd>
                    </div>
                  </>
                ) : null}
              </dl>

              <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                {!order.shipment && !order.logistics
                  ? 'Sin referencia de envío ni proyección logística disponible.'
                  : order.shipment && !order.logistics
                    ? 'Existe referencia de envío, pero su proyección logística no está disponible.'
                    : 'El paquete puede agrupar varias órdenes. No se infieren fechas estimadas de entrega ni conversaciones.'}
              </div>
            </div>
          </section>
        </div>
      </div>
      </div>

      {/* Pestaña 2: Personalización e historial v13 */}
      <div
        id="order-detail-panel-personalization"
        role="tabpanel"
        aria-labelledby="order-detail-tab-personalization"
        hidden={activeTab !== 'personalization'}
      >
        <ContractOrderPersonalizationPanel
          sale={order.external}
          isActive={activeTab === 'personalization'}
          refreshSignal={personalizationRefreshSignal}
          onSecurityError={onPersonalizationSecurityError}
          onLoadingChange={onPersonalizationLoadingChange}
        />
      </div>
    </div>
  );
}
