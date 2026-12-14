'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  LabDataSource,
  LabEnvelope,
  LabFetchError,
  LabListingRule,
} from '../lib/contracts';
import {
  buildProductsQueryString,
  buildRuleFilterChips,
  classifyRule,
  computeRuleKpis,
  dedupeListingRules,
  filterRules,
  filtersForRuleKpi,
  inferActiveRuleKpi,
  matchesRuleFilters,
  patchForRemovedRuleChip,
  type GuideRuleFilter,
  type PersonalizationRuleFilter,
  type RuleChipKey,
  type RuleFilterState,
  type RuleKpiKey,
} from '../lib/product-rules';
import { GuideAttachments } from './GuideAttachments';
import { ListingRuleForm } from './ListingRuleForm';
import { CompactTag } from './StatusBadges';

function getSourceLabel(
  source: LabDataSource | null,
  hasErrorWithEmptyData: boolean,
): string {
  if (hasErrorWithEmptyData) return 'Consulta no disponible';
  if (source === 'api') return 'API /api/v1/lab';
  if (source === 'demo-projection') return 'Vista previa local';
  return 'Catálogo local';
}

export function ProductsWorkspace({
  embedded = false,
  appEnv,
  initialRules,
  initialSource,
  initialError,
  initialFilters,
  initialSelectedId,
}: {
  embedded?: boolean;
  appEnv: string;
  initialRules: readonly LabListingRule[];
  initialSource: LabDataSource | null;
  initialError: LabFetchError | null;
  initialFilters: RuleFilterState;
  initialSelectedId: string | null;
}) {
  const [rules, setRules] = useState<LabListingRule[]>(() =>
    dedupeListingRules(initialRules),
  );
  const [source, setSource] = useState<LabDataSource | null>(initialSource);
  const [loadError, setLoadError] = useState<LabFetchError | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [filters, setFilters] = useState<RuleFilterState>(initialFilters);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [savedNotice, setSavedNotice] = useState<{
    rule: LabListingRule;
    hiddenByFilters: boolean;
  } | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const drawerCloseRef = useRef<HTMLButtonElement | null>(null);
  const lastDrawerTriggerRef = useRef<HTMLButtonElement | null>(null);
  const newRuleButtonRef = useRef<HTMLButtonElement | null>(null);
  const clearButtonRef = useRef<HTMLButtonElement | null>(null);
  const chipBarRef = useRef<HTMLDivElement | null>(null);

  const hasNoCatalogData = loadError !== null && rules.length === 0;
  const hasStaleCacheError = loadError !== null && rules.length > 0;

  const kpis = useMemo(() => computeRuleKpis(rules), [rules]);
  const activeKpi = useMemo(() => inferActiveRuleKpi(filters), [filters]);
  const filteredRules = useMemo(
    () => filterRules(rules, filters),
    [rules, filters],
  );
  const chips = useMemo(() => buildRuleFilterChips(filters), [filters]);

  const selectedRule = useMemo(
    () => (selectedId ? rules.find((r) => r.id === selectedId) ?? null : null),
    [rules, selectedId],
  );
  const selectedClassification = useMemo(
    () => (selectedRule ? classifyRule(selectedRule) : null),
    [selectedRule],
  );

  // Sincroniza URL con filtros y regla seleccionada sin alterar scroll
  useEffect(() => {
    const qs = buildProductsQueryString(filters, selectedId);
    const basePath = embedded ? '/productos?fuente=laboratorio' : '/productos';
    const nextUrl = qs ? `${basePath}${embedded ? '&' : '?'}${qs}` : basePath;
    window.history.replaceState(null, '', nextUrl);
  }, [embedded, filters, selectedId]);

  // Bloqueo de scroll y manejo de Escape para el drawer lateral
  useEffect(() => {
    if (!selectedId) return;
    drawerCloseRef.current?.focus({ preventScroll: true });

    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Si hay una guía ampliada (<dialog open>) o el modal de alta encima, ese nivel maneja Escape primero
      if (document.querySelector('dialog[open]') || showCreateModal) return;
      setSelectedId(null);
      lastDrawerTriggerRef.current?.focus({ preventScroll: true });
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedId, showCreateModal]);

  // Escape y bloqueo de scroll para el modal de Nueva regla
  useEffect(() => {
    if (!showCreateModal) return;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (document.querySelector('dialog[open]')) return;
      setShowCreateModal(false);
      newRuleButtonRef.current?.focus({ preventScroll: true });
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showCreateModal]);

  async function refreshRules(): Promise<LabListingRule[] | null> {
    if (isRefreshing) return null;
    setIsRefreshing(true);
    try {
      const response = await fetch('/api/lab/listing-rules', {
        cache: 'no-store',
      });
      const requestId = response.headers.get('x-request-id');

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as
          | Partial<LabFetchError>
          | null;
        setLoadError({
          message:
            body?.message ??
            `No se pudieron consultar las reglas (${response.status}).`,
          statusCode: response.status,
          requestId: requestId ?? body?.requestId ?? null,
          lastUpdatedAt: null,
        });
        setAnnouncement('Error al consultar reglas de personalización.');
        return null;
      }

      const envelope = (await response.json()) as LabEnvelope<LabListingRule[]>;
      const nextRules = dedupeListingRules(envelope.data ?? []);
      setRules(nextRules);
      setSource(envelope.source);
      setLoadError(null);
      setAnnouncement(`${nextRules.length} reglas cargadas correctamente.`);
      return nextRules;
    } catch {
      setLoadError({
        message: 'Error de conexión al consultar reglas en la API local.',
        statusCode: 503,
        requestId: null,
        lastUpdatedAt: null,
      });
      setAnnouncement('Sin conexión al consultar reglas.');
      return null;
    } finally {
      setIsRefreshing(false);
    }
  }

  function applyKpiFilter(kpi: RuleKpiKey) {
    if (hasNoCatalogData) return;
    const next = filtersForRuleKpi(kpi, filters.q);
    setFilters(next);
    setSavedNotice(null);
    const matchingCount = filterRules(rules, next).length;
    setAnnouncement(`Mostrando ${matchingCount} de ${rules.length} reglas.`);
  }

  function clearAllFilters() {
    const reset: RuleFilterState = {
      q: '',
      personalization: 'all',
      guide: 'all',
    };
    setFilters(reset);
    setSavedNotice(null);
    setAnnouncement(`Filtros restablecidos. ${rules.length} reglas visibles.`);
  }

  function handleRemoveChip(key: RuleChipKey, index: number) {
    const patch = patchForRemovedRuleChip(key);
    const next = { ...filters, ...patch };
    const remaining = buildRuleFilterChips(next);
    setFilters(next);

    const matchingCount = filterRules(rules, next).length;
    setAnnouncement(`Filtro eliminado. ${matchingCount} de ${rules.length} reglas.`);

    requestAnimationFrame(() => {
      if (remaining.length === 0) {
        clearButtonRef.current?.focus();
        return;
      }
      const chipButtons = chipBarRef.current?.querySelectorAll<HTMLButtonElement>(
        'button[data-chip-key]',
      );
      if (chipButtons && chipButtons.length > 0) {
        const nextIndex = Math.min(index, chipButtons.length - 1);
        chipButtons[nextIndex]?.focus();
      }
    });
  }

  function openDrawer(ruleId: string, trigger?: HTMLButtonElement | null) {
    if (trigger) lastDrawerTriggerRef.current = trigger;
    setSelectedId(ruleId);
  }

  function closeDrawer() {
    setSelectedId(null);
    lastDrawerTriggerRef.current?.focus({ preventScroll: true });
  }

  function closeCreateModal() {
    setShowCreateModal(false);
    newRuleButtonRef.current?.focus({ preventScroll: true });
  }

  async function handleRuleCreated(created: LabListingRule) {
    const refreshed = await refreshRules();
    const updatedRules = refreshed ?? dedupeListingRules([...rules, created]);
    if (!refreshed) {
      setRules(updatedRules);
      setLoadError(null);
    }
    const effectiveRule =
      updatedRules.find((r) => r.id === created.id) ?? created;
    const isVisibleUnderCurrentFilters = matchesRuleFilters(effectiveRule, filters);
    setShowCreateModal(false);
    setSavedNotice({
      rule: effectiveRule,
      hiddenByFilters: !isVisibleUnderCurrentFilters,
    });
    setAnnouncement(
      `Regla ${effectiveRule.id} guardada correctamente. ${updatedRules.length} reglas configuradas.`,
    );
    newRuleButtonRef.current?.focus({ preventScroll: true });
  }

  const sourceLabel = getSourceLabel(source, hasNoCatalogData);

  const kpiCards: Array<{
    key: RuleKpiKey;
    label: string;
    value: number | null;
    hint: string;
    tone: 'default' | 'amber';
  }> = [
    {
      key: 'all',
      label: 'Reglas configuradas',
      value: hasNoCatalogData ? null : kpis.total,
      hint: 'Todas las publicaciones con regla',
      tone: 'default',
    },
    {
      key: 'custom',
      label: 'Con personalización',
      value: hasNoCatalogData ? null : kpis.personalized,
      hint: 'Al menos una variante con grabado',
      tone: 'default',
    },
    {
      key: 'standard',
      label: 'Sin personalización',
      value: hasNoCatalogData ? null : kpis.standard,
      hint: 'Reglas únicamente estándar',
      tone: 'default',
    },
    {
      key: 'missing',
      label: 'Sin guía',
      value: hasNoCatalogData ? null : kpis.missingGuide,
      hint: 'Personalizadas sin adjuntos',
      tone: 'amber',
    },
  ];

  return (
    <div className="space-y-2.5 md:space-y-4">
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {!embedded ? (
        <header className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[22px] lg:text-2xl">
              Productos y personalización
            </h1>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
              Administra reglas de grabado, variantes y guías por publicación.
            </p>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[5px] bg-[var(--tag-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--tag-warning-ink)] whitespace-nowrap">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
            <span>Simulación · {appEnv}</span>
          </span>
        </header>
      ) : null}

      {/* Franja de contexto operativo real */}
      <section
        aria-label="Contexto del catálogo"
        className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs sm:px-4 sm:py-2.5"
      >
        <div className="flex min-w-0 flex-1 items-start gap-2 text-[var(--text-secondary)] sm:items-center">
          <span
            aria-hidden="true"
            className={`mt-1 h-2 w-2 shrink-0 rounded-full sm:mt-0 ${
              loadError ? 'bg-rose-600 dark:bg-rose-400' : 'bg-emerald-600 dark:bg-emerald-400'
            }`}
          />
          <span className="min-w-0 break-words">
            Catálogo de reglas de simulación ·{' '}
            <strong className="font-semibold text-[var(--text-primary)]">
              {sourceLabel}
            </strong>{' '}
            · Sin conexión a Mercado Libre
          </span>
        </div>

        <button
          type="button"
          disabled={isRefreshing}
          onClick={() => void refreshRules()}
          className="inline-flex min-h-[30px] shrink-0 items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-[11px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] disabled:opacity-60 sm:min-h-[32px]"
        >
          {isRefreshing ? 'Actualizando…' : 'Actualizar'}
        </button>
      </section>

      {/* Aviso de error de refresco cuando se conserva copia previa */}
      {hasStaleCacheError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-amber-600/40 bg-[var(--alert-warning-bg)] px-3.5 py-2.5 text-xs text-[var(--alert-warning-text)] sm:px-4"
        >
          <span>
            No se pudo actualizar el catálogo; mostrando la última copia consultada (
            {loadError.message}).
          </span>
          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void refreshRules()}
            className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-60"
          >
            Reintentar
          </button>
        </div>
      ) : null}

      {/* Cuatro tarjetas KPI interactivas */}
      <section
        aria-label="Indicadores de reglas"
        className="grid grid-cols-2 gap-2 md:gap-2.5 lg:grid-cols-4 xl:gap-3"
      >
        {kpiCards.map((card) => {
          const isActive = !hasNoCatalogData && activeKpi === card.key;
          const displayValue = card.value === null ? '—' : String(card.value);
          return (
            <button
              key={card.key}
              type="button"
              disabled={hasNoCatalogData}
              aria-pressed={isActive}
              onClick={() => applyKpiFilter(card.key)}
              className={`flex min-h-[58px] min-w-0 flex-col justify-between rounded-[9px] border px-3 py-2 text-left transition-colors disabled:opacity-60 md:min-h-[84px] md:px-3.5 md:py-3 lg:min-h-[92px] ${
                isActive
                  ? 'border-2 border-[var(--accent-border)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <span
                className={`text-xs font-semibold leading-tight ${
                  isActive ? 'text-[var(--accent-soft-ink)]' : 'text-[var(--text-primary)]'
                }`}
              >
                {card.label}
              </span>

              <span
                className={`mt-1 text-[22px] font-bold leading-none tracking-[-0.02em] tabular-nums md:text-[26px] lg:text-[29px] ${
                  isActive
                    ? 'text-[var(--accent-soft-ink)]'
                    : card.tone === 'amber'
                      ? 'text-[var(--num-amber)]'
                      : 'text-[var(--text-primary)]'
                }`}
              >
                {displayValue}
              </span>

              <span className="mt-1 hidden text-[11px] leading-snug text-[var(--text-secondary)] md:block">
                {card.hint}
              </span>
            </button>
          );
        })}
      </section>

      {/* Panel principal: Reglas por publicación */}
      <section
        aria-labelledby="rules-panel-title"
        className="min-w-0 overflow-hidden rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 pt-3.5 pb-2.5 sm:px-4">
          <div className="min-w-0">
            <h2
              id="rules-panel-title"
              className="text-sm font-bold text-[var(--text-primary)] sm:text-base"
            >
              Reglas por publicación
            </h2>
            <p className="hidden text-xs text-[var(--text-secondary)] sm:block">
              Consulta la configuración de cada producto.
            </p>
          </div>

          <button
            ref={newRuleButtonRef}
            type="button"
            disabled={hasNoCatalogData}
            onClick={() => {
              setSavedNotice(null);
              setShowCreateModal(true);
            }}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-[7px] bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] whitespace-nowrap transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 sm:min-h-[40px]"
          >
            + Nueva regla
          </button>
        </div>

        {/* Barra de filtros */}
        <div className="grid grid-cols-2 gap-1.5 px-3.5 pb-2.5 sm:gap-2 sm:px-4 sm:pb-3 lg:grid-cols-[minmax(180px,1fr)_minmax(150px,195px)_minmax(145px,180px)_auto] lg:items-end">
          <label className="col-span-2 block min-w-0 lg:col-span-1">
            <span className="mb-0.5 block text-[11px] font-semibold text-[var(--text-secondary)]">
              Buscar
            </span>
            <input
              id="buscar-reglas"
              type="search"
              disabled={hasNoCatalogData}
              value={filters.q}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, q: e.target.value }))
              }
              placeholder="Producto, SKU, variante o publicación…"
              className="w-full min-h-[40px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)] disabled:opacity-60"
            />
          </label>

          <label className="block min-w-0">
            <span className="mb-0.5 block text-[11px] font-semibold text-[var(--text-secondary)]">
              Personalización
            </span>
            <select
              id="filtro-personalizacion"
              disabled={hasNoCatalogData}
              value={filters.personalization}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  personalization: e.target.value as PersonalizationRuleFilter,
                }))
              }
              className="w-full min-h-[40px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] disabled:opacity-60 sm:text-sm"
            >
              <option value="all">Todas</option>
              <option value="custom">Con grabado</option>
              <option value="standard">Estándar</option>
              {kpis.undetermined > 0 || filters.personalization === 'undetermined' ? (
                <option value="undetermined">Sin determinar</option>
              ) : null}
            </select>
          </label>

          <label className="block min-w-0">
            <span className="mb-0.5 block text-[11px] font-semibold text-[var(--text-secondary)]">
              Guías
            </span>
            <select
              id="filtro-guias"
              disabled={hasNoCatalogData}
              value={filters.guide}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  guide: e.target.value as GuideRuleFilter,
                }))
              }
              className="w-full min-h-[40px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent)] disabled:opacity-60 sm:text-sm"
            >
              <option value="all">Todas</option>
              <option value="with">Con guía</option>
              <option value="without">Sin guía</option>
            </select>
          </label>

          <button
            ref={clearButtonRef}
            type="button"
            disabled={hasNoCatalogData}
            onClick={clearAllFilters}
            className="col-span-2 inline-flex min-h-[38px] items-center justify-center justify-self-end rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)] disabled:opacity-60 lg:col-span-1 lg:min-h-[40px]"
          >
            Limpiar
          </button>
        </div>

        {/* Chips removibles de filtros activos */}
        {chips.length > 0 && !hasNoCatalogData ? (
          <div
            ref={chipBarRef}
            aria-label="Filtros activos"
            className="flex flex-wrap items-center gap-1.5 px-3.5 pb-3 sm:px-4"
          >
            {chips.map((chip, idx) => (
              <button
                key={chip.key}
                type="button"
                data-chip-key={chip.key}
                aria-label={`Quitar filtro ${chip.label}`}
                onClick={() => handleRemoveChip(chip.key, idx)}
                className="inline-flex min-h-[40px] max-w-full items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 text-xs font-medium text-[var(--accent-soft-ink)] break-words [overflow-wrap:anywhere] transition-colors hover:opacity-90 sm:min-h-[32px]"
              >
                <span>{chip.label}</span>
                <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
        ) : null}

        {/* Aviso de alta confirmada */}
        {savedNotice ? (
          <div
            role="status"
            className="mx-3.5 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[7px] border border-emerald-600/35 bg-[var(--tag-success-bg)] px-3.5 py-2.5 text-xs text-[var(--tag-success-ink)] sm:mx-4"
          >
            <span>
              Regla <strong className="font-semibold">«{savedNotice.rule.id}»</strong> (
              {savedNotice.rule.name}) guardada y disponible en el catálogo.
              {savedNotice.hiddenByFilters
                ? ' Quedó oculta por los filtros actuales.'
                : ''}
            </span>
            {savedNotice.hiddenByFilters ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex min-h-[32px] items-center rounded-[6px] border border-emerald-700/30 bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                Limpiar filtros para verla
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Barra de conteo */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs text-[var(--text-secondary)] sm:px-4">
          <span aria-live="polite">
            {hasNoCatalogData
              ? 'Consulta no disponible'
              : `${filteredRules.length} de ${rules.length} ${
                  rules.length === 1 ? 'regla' : 'reglas'
                }`}
          </span>
          <span>
            {hasNoCatalogData
              ? 'Sin conexión con backend'
              : `${sourceLabel} · listado completo`}
          </span>
        </div>

        {/* Estado de error / vacío / listado */}
        {hasNoCatalogData ? (
          <div className="space-y-3 p-6 text-center" role="alert">
            <h3 className="text-sm font-semibold text-[var(--alert-danger-text)]">
              No se pudieron consultar las reglas de personalización
            </h3>
            <p className="mx-auto max-w-md text-xs text-[var(--text-secondary)]">
              {loadError.message}
              {loadError.requestId
                ? ` · Correlación: ${loadError.requestId}`
                : ''}
            </p>
            <button
              type="button"
              disabled={isRefreshing}
              onClick={() => void refreshRules()}
              className="inline-flex min-h-[42px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-60"
            >
              {isRefreshing ? 'Reintentando…' : 'Reintentar'}
            </button>
          </div>
        ) : rules.length === 0 ? (
          <div className="space-y-3 p-6 text-center">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Aún no hay reglas configuradas
            </h3>
            <p className="mx-auto max-w-md text-xs text-[var(--text-secondary)]">
              Agrega una nueva regla para configurar variantes, tipografías y guía PNG.
            </p>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex min-h-[42px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
            >
              + Nueva regla
            </button>
          </div>
        ) : filteredRules.length === 0 ? (
          <div className="space-y-3 p-6 text-center">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              No hay reglas que coincidan con los filtros
            </h3>
            <p className="mx-auto max-w-md text-xs text-[var(--text-secondary)]">
              Ajusta el texto de búsqueda o restablece los filtros activos para ver
              todas las reglas.
            </p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex min-h-[42px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <>
            {/* Tabla compacta escritorio (>= 1024px) */}
            <div className="hidden lg:block">
              <table className="w-full table-fixed border-collapse text-left text-[13px]">
                <colgroup>
                  <col style={{ width: '29%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '23%' }} />
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '11%' }} />
                </colgroup>
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-semibold text-[var(--text-secondary)]">
                    <th className="py-2.5 pl-4 pr-2.5">Producto / publicación</th>
                    <th className="px-2.5 py-2.5">SKU</th>
                    <th className="px-2.5 py-2.5">Variantes</th>
                    <th className="px-2.5 py-2.5">Personalización</th>
                    <th className="px-2.5 py-2.5">Guías</th>
                    <th className="py-2.5 pl-2.5 pr-4 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredRules.map((rule) => {
                    const meta = classifyRule(rule);
                    const isSelected = rule.id === selectedId;
                    const variantSubline =
                      meta.kind === 'undetermined'
                        ? 'Sin variantes configuradas'
                        : `${meta.personalizedVariants} de ${meta.totalVariants} con grabado`;

                    return (
                      <tr
                        key={rule.id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-[var(--accent-soft)]/50'
                            : 'hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <td className="py-3 pl-4 pr-2.5 align-middle">
                          <span className="block break-words [overflow-wrap:anywhere] font-semibold text-[var(--text-primary)]">
                            {rule.name}
                          </span>
                          <span className="mt-0.5 block break-words [overflow-wrap:anywhere] font-mono text-[11px] text-[var(--text-secondary)]">
                            {rule.id}
                          </span>
                        </td>

                        <td className="px-2.5 py-3 align-middle break-words [overflow-wrap:anywhere] text-[var(--text-primary)]">
                          {rule.sku}
                        </td>

                        <td className="px-2.5 py-3 align-middle font-semibold tabular-nums text-[var(--text-primary)]">
                          {meta.totalVariants}
                        </td>

                        <td className="px-2.5 py-3 align-middle">
                          <div className="flex flex-col items-start gap-0.5">
                            {meta.kind === 'personalized' ? (
                              <CompactTag
                                label="Con grabado"
                                tone="success"
                                showDot
                              />
                            ) : meta.kind === 'standard' ? (
                              <CompactTag label="Estándar" tone="neutral" showDot />
                            ) : (
                              <CompactTag
                                label="Sin determinar"
                                tone="neutral"
                                showDot
                              />
                            )}
                            <span className="text-[11px] text-[var(--text-secondary)]">
                              {variantSubline}
                            </span>
                          </div>
                        </td>

                        <td className="px-2.5 py-3 align-middle">
                          {meta.hasGuide ? (
                            <CompactTag label="1 guía" tone="neutral" showDot />
                          ) : meta.missingGuide ? (
                            <CompactTag label="Sin guía" tone="warning" showDot />
                          ) : (
                            <CompactTag label="Sin guía" tone="neutral" showDot />
                          )}
                        </td>

                        <td className="py-3 pl-2.5 pr-4 text-right align-middle">
                          <button
                            type="button"
                            onClick={(e) => openDrawer(rule.id, e.currentTarget)}
                            aria-label={`Ver regla de ${rule.name}`}
                            aria-expanded={isSelected}
                            className={`inline-flex min-h-[36px] items-center rounded-[6px] border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                              isSelected
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-text)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]'
                            }`}
                          >
                            {isSelected ? 'Abierta' : 'Ver →'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tarjetas responsivas tableta y móvil (< 1024px) */}
            <div className="space-y-2 p-2.5 sm:p-3 lg:hidden">
              {filteredRules.map((rule) => {
                const meta = classifyRule(rule);
                const isSelected = rule.id === selectedId;
                const variantText =
                  meta.kind === 'undetermined'
                    ? 'Sin variantes configuradas'
                    : `${meta.totalVariants} variantes · ${meta.personalizedVariants} de ${meta.totalVariants} con grabado`;

                return (
                  <article
                    key={rule.id}
                    className={`min-w-0 rounded-[9px] border p-3 ${
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]/35'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="break-words [overflow-wrap:anywhere] text-sm font-bold text-[var(--text-primary)]">
                          {rule.name}
                        </p>
                        <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-xs text-[var(--text-secondary)]">
                          <span className="font-medium text-[var(--text-primary)]/85">
                            {rule.sku}
                          </span>{' '}
                          · <span className="font-mono">{rule.id}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          {variantText}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => openDrawer(rule.id, e.currentTarget)}
                        aria-label={`Ver regla de ${rule.name}`}
                        aria-expanded={isSelected}
                        className={`inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[7px] border px-3.5 text-xs font-semibold whitespace-nowrap ${
                          isSelected
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-text)] hover:border-[var(--accent)]'
                        }`}
                      >
                        {isSelected ? 'Abierta' : 'Ver →'}
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {meta.kind === 'personalized' ? (
                        <CompactTag label="Con grabado" tone="success" showDot />
                      ) : meta.kind === 'standard' ? (
                        <CompactTag label="Estándar" tone="neutral" showDot />
                      ) : (
                        <CompactTag label="Sin determinar" tone="neutral" showDot />
                      )}

                      {meta.hasGuide ? (
                        <CompactTag label="1 guía" tone="neutral" showDot />
                      ) : meta.missingGuide ? (
                        <CompactTag label="Sin guía" tone="warning" showDot />
                      ) : (
                        <CompactTag label="Sin guía" tone="neutral" showDot />
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Drawer lateral de detalle de regla */}
      {selectedId ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-rule-title"
            className="flex h-full w-full flex-col bg-[var(--bg-canvas)] shadow-2xl md:max-w-[590px] md:border-l md:border-[var(--border-subtle)]"
          >
            <header className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Detalle de regla
                </p>
                <h2
                  id="drawer-rule-title"
                  className="mt-1 break-words [overflow-wrap:anywhere] text-lg font-bold text-[var(--text-primary)] sm:text-xl"
                >
                  {selectedRule ? selectedRule.name : selectedId}
                </h2>
                {selectedRule ? (
                  <p className="mt-0.5 break-words [overflow-wrap:anywhere] font-mono text-xs text-[var(--text-secondary)]">
                    {selectedRule.id} · {selectedRule.sku}
                  </p>
                ) : null}
              </div>

              <button
                ref={drawerCloseRef}
                type="button"
                onClick={closeDrawer}
                aria-label="Cerrar detalle"
                className="inline-flex min-h-[40px] shrink-0 items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] sm:min-h-[36px]"
              >
                Cerrar ×
              </button>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
              {!selectedRule || !selectedClassification ? (
                <div
                  role="alert"
                  className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs text-[var(--text-secondary)]"
                >
                  <p className="font-semibold text-[var(--text-primary)]">
                    Regla no encontrada en el catálogo cargado
                  </p>
                  <p className="mt-1">
                    No existe una publicación configurada con identificador{' '}
                    <code className="font-mono">{selectedId}</code>.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedClassification.kind === 'personalized' ? (
                      <CompactTag label="Con grabado" tone="success" showDot />
                    ) : selectedClassification.kind === 'standard' ? (
                      <CompactTag label="Estándar" tone="neutral" showDot />
                    ) : (
                      <CompactTag label="Sin determinar" tone="neutral" showDot />
                    )}

                    {selectedClassification.hasGuide ? (
                      <CompactTag label="1 guía" tone="neutral" showDot />
                    ) : selectedClassification.missingGuide ? (
                      <CompactTag label="Sin guía" tone="warning" showDot />
                    ) : (
                      <CompactTag label="Sin guía" tone="neutral" showDot />
                    )}
                  </div>

                  {/* Variantes */}
                  <section className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      Variantes · {selectedClassification.totalVariants}
                    </h3>

                    {selectedClassification.variantsList.length === 0 ? (
                      <p className="mt-2 text-xs text-[var(--text-secondary)]">
                        Sin variantes configuradas (clasificación indeterminada).
                      </p>
                    ) : (
                      <ul className="mt-2 divide-y divide-[var(--border-subtle)]">
                        {selectedClassification.variantsList.map((variant) => (
                          <li
                            key={variant.key}
                            className="flex items-center justify-between gap-2 py-2 text-xs first:pt-1 last:pb-0"
                          >
                            <span className="min-w-0 break-words [overflow-wrap:anywhere] font-medium text-[var(--text-primary)]">
                              {variant.key}
                            </span>
                            {variant.personalized ? (
                              <CompactTag label="Grabado" tone="success" showDot />
                            ) : (
                              <CompactTag label="Estándar" tone="neutral" showDot />
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* Plantilla */}
                  <section className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      Plantilla de personalización
                    </h3>

                    {selectedRule.template ? (
                      <pre className="mt-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 font-sans text-xs leading-relaxed text-[var(--text-primary)]">
                        {selectedRule.template}
                      </pre>
                    ) : (
                      <p className="mt-2 text-xs text-[var(--text-secondary)]">
                        {selectedClassification.kind === 'standard'
                          ? 'Sin plantilla registrada (publicación estándar).'
                          : 'Sin plantilla registrada.'}
                      </p>
                    )}

                    <p className="mt-2 text-[11px] text-[var(--text-secondary)]">
                      Se muestran los valores guardados, sin evaluación ni envío a
                      compradores.
                    </p>
                  </section>

                  {/* Tipografías */}
                  <section className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      Tipografías
                    </h3>

                    {selectedRule.fonts && selectedRule.fonts.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {selectedRule.fonts.map((font) => (
                          <CompactTag key={font} label={font} tone="neutral" />
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[var(--text-secondary)]">
                        Sin tipografías registradas.
                      </p>
                    )}
                  </section>

                  {/* Guías adjuntas */}
                  <section className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      Guías adjuntas ·{' '}
                      {selectedClassification.guideAttachment ? 1 : 0}
                    </h3>

                    {selectedClassification.guideAttachment ? (
                      <GuideAttachments
                        attachments={[selectedClassification.guideAttachment]}
                        listingRules={rules}
                      />
                    ) : (
                      <p className="mt-2 text-xs text-[var(--text-secondary)]">
                        {selectedClassification.kind === 'personalized'
                          ? 'No hay guía adjunta para esta regla con grabado.'
                          : 'No hay guía adjunta. Regla estándar.'}
                      </p>
                    )}
                  </section>

                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Solo lectura de configuración existente; sin edición ni
                    sincronización externa en esta vista.
                  </p>
                </>
              )}
            </div>
          </aside>
        </div>
      ) : null}

      {/* Modal para flujo existente de Nueva regla (ListingRuleForm) */}
      {showCreateModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-new-rule-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-0 sm:p-4"
        >
          <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--bg-canvas)] shadow-2xl sm:h-auto sm:max-h-[90dvh] sm:max-w-3xl sm:rounded-xl sm:border sm:border-[var(--border-subtle)]">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-5">
              <h2
                id="modal-new-rule-title"
                className="text-sm font-bold text-[var(--text-primary)] sm:text-base"
              >
                Alta de regla de personalización
              </h2>
              <button
                type="button"
                onClick={closeCreateModal}
                aria-label="Cerrar formulario"
                className="inline-flex min-h-[38px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                Cerrar ×
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
              <ListingRuleForm
                existingRules={rules}
                onCancel={closeCreateModal}
                onCreated={handleRuleCreated}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
