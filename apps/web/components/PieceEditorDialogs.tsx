'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { PieceInfo, PiecePlan } from '@lumaes/contracts';
import { CATALOG_MAX_BODY_BYTES, measureUtf8Bytes, type CatalogClientError } from '../lib/catalog-contract';
import {
  buildPiecePreviewPayloadCheck,
  buildPieceRequirementsPayload,
  buildPieceSaveConfirmFromPreview,
  computeStructuralDraftAssignmentCount,
  getPieceFieldLabel,
  getPieceFieldMeta,
  inspectImportListLocal,
  PIECE_MAX_FIELD_UTF16,
  PIECE_MAX_NOTICES,
  PIECE_MAX_REASON_CHARS,
  PIECE_REQ_MAX_ALTERNATIVES,
  PIECE_REQ_MAX_EXCLUSIONS,
  postExplicitEvaluateOrder,
  postPiecePreviewCommand,
  postPieceRequirementsCommand,
  postPieceSaveCommand,
  summarizePiecePlanComparison,
  validateAndBuildPiecePlanPayload,
  type PieceEditorDraft,
  type PieceFieldKey,
  type PiecePreviewCommand,
  type PiecePreviewResponse,
} from '../lib/piece-editor-contract';
import { CompactTag } from './StatusBadges';

export interface CorrelatedNoticeOption {
  notice: string;
  observed: string;
  origin: string;
  pack: string;
  files: { id: string; name: string | null; state: 'UNVERIFIED' | 'BLOCKED' }[];
}

interface ModalBaseProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  closeDisabled?: boolean;
  children: React.ReactNode;
}

function ModalShell({
  title,
  subtitle,
  onClose,
  closeDisabled = false,
  children,
}: ModalBaseProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !closeDisabled) {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, closeDisabled]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && !closeDisabled) onClose();
      }}
    >
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="piece-dialog-heading"
        className="flex max-h-[90vh] w-full max-w-[720px] flex-col overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2
              id="piece-dialog-heading"
              className="text-base font-bold text-[var(--text-primary)] sm:text-lg"
            >
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{subtitle}</p>
            ) : null}
          </div>
          <button
            ref={closeRef}
            type="button"
            disabled={closeDisabled}
            onClick={onClose}
            className="inline-flex min-h-[40px] shrink-0 items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
          >
            Cerrar
          </button>
        </header>
        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs sm:p-5">{children}</div>
      </div>
    </div>
  );
}

// =========================================================================
// 1. Diálogo de edición completa del plan (`pieceSave`)
// =========================================================================

export function PlanEditDialog({
  sale,
  lineUuid,
  lineLabel,
  lineQuantity,
  expectedVersion,
  draft,
  onChangeDraft,
  allowedFields,
  correlatedNotices,
  hasStaleOrReleaseRisk,
  hasServerConflict,
  latestServerVersion,
  serverPlan,
  serverNotices,
  onConflictReload,
  onSaved,
  onSecurityBarrier,
  onClose,
}: {
  sale: string;
  lineUuid: string;
  lineLabel: string;
  lineQuantity: number;
  expectedVersion: number;
  draft: PieceEditorDraft;
  onChangeDraft: (next: PieceEditorDraft) => void;
  allowedFields: readonly PieceFieldKey[];
  correlatedNotices: readonly CorrelatedNoticeOption[];
  hasStaleOrReleaseRisk: boolean;
  hasServerConflict: boolean;
  latestServerVersion: number;
  serverPlan: PiecePlan;
  serverNotices: readonly string[];
  onConflictReload: () => Promise<void>;
  onSaved: (saved: PieceInfo) => Promise<void>;
  onSecurityBarrier: (err: CatalogClientError) => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [outagePendingCheck, setOutagePendingCheck] = useState(false);
  const [confirmedImpact, setConfirmedImpact] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const availableFiles = useMemo(() => {
    const selectedSet = new Set(draft.notices);
    const options: { id: string; label: string }[] = [];
    for (const opt of correlatedNotices) {
      if (!selectedSet.has(opt.notice)) continue;
      for (const f of opt.files) {
        if (f.state === 'UNVERIFIED') {
          options.push({
            id: f.id,
            label: `${f.name ?? 'archivo'} (${opt.notice.slice(0, 8)}… · UNVERIFIED)`,
          });
        }
      }
    }
    return options;
  }, [correlatedNotices, draft.notices]);

  const correlatedFilesSet = useMemo(
    () => new Set(availableFiles.map((x) => x.id)),
    [availableFiles],
  );

  const previewCheck = useMemo(
    () =>
      validateAndBuildPiecePlanPayload({
        draft,
        lineQuantity,
        allowedFields,
        correlatedFiles: availableFiles.length > 0 ? correlatedFilesSet : undefined,
      }),
    [draft, lineQuantity, allowedFields, availableFiles.length, correlatedFilesSet],
  );

  const estimatedBytes = useMemo(() => {
    if (!previewCheck.ok) return 0;
    return measureUtf8Bytes(
      JSON.stringify({
        op: 'pieceSave',
        sale,
        line: lineUuid,
        expected: expectedVersion,
        evaluation: '00000000-0000-4000-8000-000000000000',
        reason: previewCheck.data.reason,
        plan: previewCheck.data.plan,
        ...(previewCheck.data.notices.length > 0 ? { notices: previewCheck.data.notices } : {}),
      }),
    );
  }, [previewCheck, sale, lineUuid, expectedVersion]);

  const structuralAssigned = previewCheck.ok
    ? computeStructuralDraftAssignmentCount(previewCheck.data.plan, lineQuantity)
    : null;

  async function handleSave() {
    if (busy || outagePendingCheck) return;
    if (!confirmedImpact) {
      setErrorMsg('Confirma explícitamente el guardado de la nueva revisión.');
      return;
    }
    if (!previewCheck.ok) {
      setErrorMsg(previewCheck.message);
      return;
    }
    if (estimatedBytes > CATALOG_MAX_BODY_BYTES) {
      setErrorMsg(
        `El cuerpo completo pesa ${estimatedBytes} bytes UTF-8 y supera los ${CATALOG_MAX_BODY_BYTES} bytes (413). No se truncará tu propuesta.`,
      );
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setStatusMsg('Evaluando catálogo vigente antes de guardar…');

    const evalRes = await postExplicitEvaluateOrder(sale);
    if (!evalRes.ok) {
      setBusy(false);
      setStatusMsg(null);
      if ('error' in evalRes) {
        if (evalRes.error.securityBarrier) {
          onSecurityBarrier(evalRes.error);
          return;
        }
        if (evalRes.error.statusCode === 503 || evalRes.error.kind === 'network') {
          setOutagePendingCheck(true);
        }
        setErrorMsg(evalRes.error.message);
      }
      return;
    }

    const command = {
      op: 'pieceSave' as const,
      sale,
      line: lineUuid,
      expected: hasServerConflict ? latestServerVersion : expectedVersion,
      evaluation: evalRes.data.request,
      reason: previewCheck.data.reason,
      plan: previewCheck.data.plan,
      ...(previewCheck.data.notices.length > 0 ? { notices: previewCheck.data.notices } : {}),
    };

    const fullBytes = measureUtf8Bytes(JSON.stringify(command));
    if (fullBytes > CATALOG_MAX_BODY_BYTES) {
      setBusy(false);
      setStatusMsg(null);
      setErrorMsg(
        `El cuerpo completo (${fullBytes} bytes UTF-8) supera el límite de ${CATALOG_MAX_BODY_BYTES} bytes (413). Conserva o simplifica el borrador sin truncarlo.`,
      );
      return;
    }

    setStatusMsg('Guardando revisión completa en custodia…');
    const saveRes = await postPieceSaveCommand(command);

    if (!saveRes.ok) {
      if ('error' in saveRes) {
        if (saveRes.error.securityBarrier) {
          setBusy(false);
          setStatusMsg(null);
          onSecurityBarrier(saveRes.error);
          return;
        }
        if (saveRes.error.statusCode === 409) {
          setConfirmedImpact(false);
          setStatusMsg('Recargando versión vigente del servidor tras conflicto (409)…');
          try {
            await onConflictReload();
          } finally {
            setBusy(false);
            setStatusMsg(null);
            setErrorMsg(saveRes.error.message);
          }
          return;
        }
        if (saveRes.error.statusCode === 503 || saveRes.error.kind === 'network') {
          setOutagePendingCheck(true);
        }
        setErrorMsg(saveRes.error.message);
      }
      setBusy(false);
      setStatusMsg(null);
      return;
    }

    setBusy(false);
    setStatusMsg(null);

    if (saveRes.data.outcome !== 'OK') {
      setErrorMsg(
        `El guardado no pudo completarse porque una evidencia vinculada devolvió estado ${saveRes.data.outcome}. Tu propuesta local se conserva en memoria.`,
      );
      return;
    }

    await onSaved(saveRes.data);
  }

  function updateCommonField(key: PieceFieldKey, val: string) {
    onChangeDraft({
      ...draft,
      common: { ...draft.common, [key]: val },
    });
  }

  function addGroup() {
    const lastTo =
      draft.groups.length > 0 ? Number(draft.groups[draft.groups.length - 1].toText) || 0 : 0;
    const nextFrom = Math.min(lineQuantity, lastTo + 1);
    onChangeDraft({
      ...draft,
      groups: [
        ...draft.groups,
        { fromText: String(nextFrom), toText: String(lineQuantity), fields: {} },
      ],
    });
  }

  function addUnit() {
    onChangeDraft({
      ...draft,
      units: [...draft.units, { pieceText: '1', fields: {} }],
    });
  }

  return (
    <ModalShell
      title={`Editar plan completo · ${lineLabel}`}
      subtitle={`Línea con ${lineQuantity} unidades · versión esperada ${
        hasServerConflict ? latestServerVersion : expectedVersion
      } (${expectedVersion === 0 ? 'alta inicial' : 'nueva revisión'})`}
      onClose={onClose}
      closeDisabled={busy}
    >
      <div className="rounded-[8px] border border-[var(--alert-warning-text)] bg-[var(--tag-warning-bg)] p-3 text-[var(--tag-warning-ink)]">
        <p className="font-bold">Revisión completa e impacto de reinicio integral</p>
        <p className="mt-0.5 leading-relaxed">
          Cada guardado crea una revisión nueva sustituyendo el plan completo (compartido, grupos, unidades y avisos vinculados). No modifica directamente revisiones históricas ni aprueba la producción.
          {hasStaleOrReleaseRisk
            ? ' Esta orden ya tiene evaluación o trabajo previo: cambiar instrucciones invalidará evaluaciones o liberaciones anteriores y requerirá nueva aprobación y reinicio integral en v17.'
            : ''}
        </p>
      </div>

      {hasServerConflict ? (
        <div
          role="alert"
          data-testid="plan-conflict-comparison"
          className="space-y-2 rounded-[8px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-3 text-[var(--tag-danger-ink)]"
        >
          <p className="font-bold">
            Conflicto detectado (409): versión vigente actualizada a v{latestServerVersion}
          </p>
          <p>
            Se conservó íntegramente tu propuesta local en memoria sin mezclar cambios. Compara ambos planes y vuelve a confirmar explícitamente si deseas reemplazar la versión v{latestServerVersion}.
          </p>
          <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
            <div className="rounded-[6px] border border-current/25 bg-[var(--bg-surface)] p-2 text-[11px] text-[var(--text-primary)]">
              <p className="font-bold">Versión vigente en servidor (v{latestServerVersion})</p>
              <ul className="mt-1 space-y-0.5 text-[var(--text-secondary)]">
                {summarizePiecePlanComparison(serverPlan, serverNotices).map((item) => (
                  <li key={item} className="break-words [overflow-wrap:anywhere]">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-[6px] border border-current/25 bg-[var(--bg-surface)] p-2 text-[11px] text-[var(--text-primary)]">
              <p className="font-bold">Tu propuesta local conservada</p>
              <ul className="mt-1 space-y-0.5 text-[var(--text-secondary)]">
                {summarizePiecePlanComparison(
                  previewCheck.ok ? previewCheck.data.plan : undefined,
                  previewCheck.ok ? previewCheck.data.notices : draft.notices,
                ).map((item) => (
                  <li key={item} className="break-words [overflow-wrap:anywhere]">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {/* Campos compartidos (common) */}
      <section className="space-y-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-primary)]">
            1. Instrucciones compartidas (aplica a las {lineQuantity} unidades)
          </h3>
          <CompactTag label="common" tone="neutral" />
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {allowedFields.map((key) => {
            const meta = getPieceFieldMeta(key);
            if (key === 'file') {
              return (
                <div key={key} className="min-w-0 sm:col-span-2">
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    {meta.label} compartido (solo adjuntos de avisos seleccionados)
                  </label>
                  <select
                    value={draft.common.file ?? ''}
                    onChange={(e) => updateCommonField('file', e.target.value)}
                    className="h-[40px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="">Sin archivo compartido</option>
                    {availableFiles.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
              );
            }
            return (
              <div key={key} className="min-w-0">
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  {meta.label}
                </label>
                <input
                  type="text"
                  maxLength={PIECE_MAX_FIELD_UTF16}
                  value={draft.common[key] ?? ''}
                  onChange={(e) => updateCommonField(key, e.target.value)}
                  placeholder={meta.placeholder}
                  className="h-[40px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* Grupos por rangos inclusivos */}
      <section className="space-y-2.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-primary)]">
              2. Grupos por rango inclusivo ({draft.groups.length})
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Orden creciente sin superposición entre 1 y {lineQuantity}.
            </p>
          </div>
          <button
            type="button"
            onClick={addGroup}
            className="inline-flex min-h-[36px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            + Agregar grupo
          </button>
        </div>

        {draft.groups.map((grp, idx) => (
          <div
            key={idx}
            className="space-y-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1 font-semibold">
                  <span>Desde</span>
                  <input
                    type="number"
                    min={1}
                    max={lineQuantity}
                    value={grp.fromText}
                    onChange={(e) => {
                      const next = [...draft.groups];
                      next[idx] = { ...grp, fromText: e.target.value };
                      onChangeDraft({ ...draft, groups: next });
                    }}
                    className="h-[36px] w-20 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs"
                  />
                </label>
                <label className="flex items-center gap-1 font-semibold">
                  <span>Hasta</span>
                  <input
                    type="number"
                    min={1}
                    max={lineQuantity}
                    value={grp.toText}
                    onChange={(e) => {
                      const next = [...draft.groups];
                      next[idx] = { ...grp, toText: e.target.value };
                      onChangeDraft({ ...draft, groups: next });
                    }}
                    className="h-[36px] w-20 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChangeDraft({
                    ...draft,
                    groups: draft.groups.filter((_, i) => i !== idx),
                  })
                }
                className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--alert-danger-text)] px-2.5 text-[11px] font-semibold text-[var(--alert-danger-text)]"
              >
                Eliminar grupo
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {allowedFields
                .filter((k) => k !== 'file')
                .map((key) => (
                  <label key={key} className="block">
                    <span className="mb-0.5 block text-[11px] text-[var(--text-secondary)]">
                      {getPieceFieldLabel(key)}
                    </span>
                    <input
                      type="text"
                      maxLength={PIECE_MAX_FIELD_UTF16}
                      value={grp.fields[key] ?? ''}
                      onChange={(e) => {
                        const next = [...draft.groups];
                        next[idx] = {
                          ...grp,
                          fields: { ...grp.fields, [key]: e.target.value },
                        };
                        onChangeDraft({ ...draft, groups: next });
                      }}
                      className="h-[36px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs"
                    />
                  </label>
                ))}
            </div>
          </div>
        ))}
      </section>

      {/* Instrucciones / excepciones individuales (units) */}
      <section className="space-y-2.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-primary)]">
              3. Unidades individuales y excepciones ({draft.units.length})
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Identificadas por ordinal único (1..{lineQuantity}). Dos piezas pueden repetir el mismo texto.
            </p>
          </div>
          <button
            type="button"
            onClick={addUnit}
            className="inline-flex min-h-[36px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            + Agregar excepción
          </button>
        </div>

        <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
          {draft.units.map((u, idx) => (
            <div
              key={idx}
              className="space-y-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 font-semibold">
                  <span>Pieza #</span>
                  <input
                    type="number"
                    min={1}
                    max={lineQuantity}
                    value={u.pieceText}
                    onChange={(e) => {
                      const next = [...draft.units];
                      next[idx] = { ...u, pieceText: e.target.value };
                      onChangeDraft({ ...draft, units: next });
                    }}
                    className="h-[36px] w-24 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onChangeDraft({
                      ...draft,
                      units: draft.units.filter((_, i) => i !== idx),
                    })
                  }
                  className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--alert-danger-text)] px-2.5 text-[11px] font-semibold text-[var(--alert-danger-text)]"
                >
                  Eliminar excepción
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {allowedFields.map((key) => (
                  <label key={key} className="block">
                    <span className="mb-0.5 block text-[11px] text-[var(--text-secondary)]">
                      {getPieceFieldLabel(key)}
                    </span>
                    {key === 'file' ? (
                      <select
                        value={u.fields.file ?? ''}
                        onChange={(e) => {
                          const next = [...draft.units];
                          next[idx] = { ...u, fields: { ...u.fields, file: e.target.value } };
                          onChangeDraft({ ...draft, units: next });
                        }}
                        className="h-[36px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs"
                      >
                        <option value="">Sin archivo</option>
                        {availableFiles.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        maxLength={PIECE_MAX_FIELD_UTF16}
                        value={u.fields[key] ?? ''}
                        onChange={(e) => {
                          const next = [...draft.units];
                          next[idx] = { ...u, fields: { ...u.fields, [key]: e.target.value } };
                          onChangeDraft({ ...draft, units: next });
                        }}
                        className="h-[36px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs"
                      />
                    )}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Evidencias correlacionadas (notices <= 10) */}
      <section className="space-y-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-primary)]">
            4. Evidencias de mensajes vinculadas ({draft.notices.length}/{PIECE_MAX_NOTICES})
          </h3>
        </div>
        {correlatedNotices.length === 0 ? (
          <p className="text-[11px] text-[var(--text-secondary)]">
            Sin avisos correlacionados disponibles en esta venta. Se conservarán los UUID previos si existían.
          </p>
        ) : (
          <div className="space-y-1.5">
            {correlatedNotices.map((opt) => {
              const checked = draft.notices.includes(opt.notice);
              return (
                <label
                  key={opt.notice}
                  className="flex cursor-pointer items-center gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      if (e.target.checked) {
                        if (draft.notices.length >= PIECE_MAX_NOTICES) return;
                        onChangeDraft({
                          ...draft,
                          notices: [...draft.notices, opt.notice],
                        });
                      } else {
                        onChangeDraft({
                          ...draft,
                          notices: draft.notices.filter((n) => n !== opt.notice),
                        });
                      }
                    }}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span className="font-mono text-[11px] text-[var(--text-primary)]">
                    {opt.notice}
                  </span>
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    · origen {opt.origin}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </section>

      {/* Motivo + Confirmación + Resumen de tamaño */}
      <section className="space-y-2.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
        <label className="block font-semibold text-[var(--text-primary)]">
          Motivo de la revisión (1–{PIECE_MAX_REASON_CHARS} caracteres)
          <input
            id="edit-plan-reason"
            type="text"
            maxLength={PIECE_MAX_REASON_CHARS}
            value={draft.reason}
            onChange={(e) => {
              setErrorMsg(null);
              onChangeDraft({ ...draft, reason: e.target.value });
            }}
            placeholder="Ej. Actualización de frase compartida y excepción pieza 12"
            className="mt-1 h-[40px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-normal text-[var(--text-primary)]"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
          <span>
            Vista previa estructural local (sin validar suficiencia):{' '}
            <strong className="text-[var(--text-primary)]">
              {structuralAssigned !== null ? `${structuralAssigned}/${lineQuantity} cubiertas` : 'Revisar campos'}
            </strong>
          </span>
          <span>
            Tamaño estimado de envío:{' '}
            <strong
              className={
                estimatedBytes > CATALOG_MAX_BODY_BYTES
                  ? 'text-[var(--alert-danger-text)]'
                  : 'text-[var(--text-primary)]'
              }
            >
              {estimatedBytes} / {CATALOG_MAX_BODY_BYTES} bytes UTF-8
            </strong>
          </span>
        </div>

        <label className="flex cursor-pointer items-start gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2">
          <input
            type="checkbox"
            checked={confirmedImpact}
            onChange={(e) => setConfirmedImpact(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
          />
          <span className="text-[11px] leading-snug text-[var(--text-primary)]">
            {hasServerConflict
              ? `Revisé la versión vigente en servidor (v${latestServerVersion}) y confirmo reemplazarla con mi propuesta actual (no implica aprobación automática).`
              : 'Confirmo guardar la revisión completa en custodia (se ejecutará evaluación explícita previa y no implica aprobación automática).'}
          </span>
        </label>
      </section>

      {statusMsg ? (
        <p role="status" className="text-xs font-medium text-[var(--accent-text)]">
          {statusMsg}
        </p>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-3 text-xs text-[var(--tag-danger-ink)]"
        >
          <p className="font-bold">{errorMsg}</p>
          {outagePendingCheck ? (
            <button
              type="button"
              onClick={async () => {
                await onConflictReload();
                setOutagePendingCheck(false);
              }}
              className="mt-2 inline-flex min-h-[36px] items-center rounded-[6px] border border-current bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)]"
            >
              Consultar estado vigente en servidor
            </button>
          ) : null}
        </div>
      ) : null}

      <footer className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          className="inline-flex min-h-[42px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
        >
          Cancelar cambios
        </button>
        <button
          type="button"
          disabled={busy || outagePendingCheck}
          onClick={() => void handleSave()}
          className="inline-flex min-h-[42px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          {busy ? 'Guardando…' : 'Guardar revisión completa'}
        </button>
      </footer>
    </ModalShell>
  );
}

// =========================================================================
// 2. Diálogo de importación (`piecePreview` -> `pieceSave` con `confirm`)
// =========================================================================

export function ImportNamesDialog({
  sale,
  lineUuid,
  lineLabel,
  lineQuantity,
  expectedVersion,
  basePlan,
  baseNotices,
  allowedFields,
  onConflictReload,
  onSaved,
  onSecurityBarrier,
  onClose,
}: {
  sale: string;
  lineUuid: string;
  lineLabel: string;
  lineQuantity: number;
  expectedVersion: number;
  basePlan: PiecePlan;
  baseNotices: readonly string[];
  allowedFields: readonly PieceFieldKey[];
  onConflictReload: () => Promise<void>;
  onSaved: (saved: PieceInfo) => Promise<void>;
  onSecurityBarrier: (err: CatalogClientError) => void;
  onClose: () => void;
}) {
  const availableColumns = (['name', 'text'] as const).filter((c) => allowedFields.includes(c));
  const [column, setColumn] = useState<'name' | 'text'>(availableColumns[0] ?? 'name');
  const [rawList, setRawList] = useState('');
  const [reason, setReason] = useState('');
  const [dropCollidingUnits, setDropCollidingUnits] = useState(false);

  const [busy, setBusy] = useState(false);
  const [outagePendingCheck, setOutagePendingCheck] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [previewState, setPreviewState] = useState<{
    command: PiecePreviewCommand;
    response: Extract<PiecePreviewResponse, { outcome: 'OK' }>;
    saveBytes: number;
  } | null>(null);

  // Plan base conservando common y groups; conserva units salvo limpieza explícita por colisión
  const effectivePlan = useMemo<PiecePlan>(() => {
    const clean: PiecePlan = {};
    if (basePlan.common && Object.keys(basePlan.common).length > 0) clean.common = basePlan.common;
    if (basePlan.groups && basePlan.groups.length > 0) clean.groups = basePlan.groups;
    if (!dropCollidingUnits && basePlan.units && basePlan.units.length > 0) {
      clean.units = basePlan.units;
    }
    return clean;
  }, [basePlan, dropCollidingUnits]);

  const localCheck = useMemo(
    () =>
      inspectImportListLocal({
        rawList,
        column,
        lineQuantity,
        allowedFields,
        existingUnits: effectivePlan.units ?? [],
      }),
    [rawList, column, lineQuantity, allowedFields, effectivePlan.units],
  );

  // Medición en vivo sobre el cuerpo equivalente al JSON de previsualización (con placeholder UUID de evaluation)
  const localByteEstimate = useMemo(() => {
    const probe = buildPiecePreviewPayloadCheck({
      sale,
      line: lineUuid,
      expected: expectedVersion,
      evaluation: '00000000-0000-4000-8000-000000000000',
      reason: reason.trim() ? reason : 'Importación',
      plan: effectivePlan,
      notices: [...baseNotices],
      list: localCheck.normalizedText,
      column,
    });
    if (probe.ok) {
      return {
        previewBytes: probe.previewBytes,
        saveBytesEstimate: probe.estimatedSaveBytes,
        exceeds: probe.previewBytes > CATALOG_MAX_BODY_BYTES || probe.estimatedSaveBytes > CATALOG_MAX_BODY_BYTES,
      };
    }
    return {
      previewBytes: probe.bytes ?? measureUtf8Bytes(rawList),
      saveBytesEstimate: (probe.bytes ?? measureUtf8Bytes(rawList)) + 74,
      exceeds: probe.statusCode === 413,
    };
  }, [sale, lineUuid, expectedVersion, reason, effectivePlan, baseNotices, localCheck.normalizedText, column, rawList]);

  function invalidatePreview() {
    setPreviewState(null);
    setErrorMsg(null);
  }

  async function handlePreview() {
    if (busy || outagePendingCheck) return;
    if (!reason.trim() || reason.length > PIECE_MAX_REASON_CHARS) {
      setErrorMsg('Indica un motivo válido (1–200 caracteres) antes de previsualizar.');
      return;
    }
    if (!localCheck.ok) {
      setErrorMsg(localCheck.errorMessage ?? 'La lista ingresada no es válida.');
      return;
    }
    if (localCheck.collidingUnits.length > 0) {
      setErrorMsg(
        `Colisión con unidades individuales ya existentes en ordinales: ${localCheck.collidingUnits.slice(0, 12).join(', ')}. La importación inicia en ordinal 1 y no sobrescribe silenciosamente excepciones individuales.`,
      );
      return;
    }
    if (localByteEstimate.previewBytes > CATALOG_MAX_BODY_BYTES) {
      setErrorMsg(
        `El cuerpo completo de previsualización pesa ${localByteEstimate.previewBytes} bytes UTF-8 y supera los ${CATALOG_MAX_BODY_BYTES} bytes permitidos (HTTP 413). No se truncará ni dividirá en múltiples guardados.`,
      );
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setStatusMsg('Evaluando catálogo para preparar vista previa segura…');

    const evalRes = await postExplicitEvaluateOrder(sale);
    if (!evalRes.ok) {
      setBusy(false);
      setStatusMsg(null);
      if ('error' in evalRes) {
        if (evalRes.error.securityBarrier) {
          onSecurityBarrier(evalRes.error);
          return;
        }
        if (evalRes.error.statusCode === 503 || evalRes.error.kind === 'network') {
          setOutagePendingCheck(true);
        }
        setErrorMsg(evalRes.error.message);
      }
      return;
    }

    const built = buildPiecePreviewPayloadCheck({
      sale,
      line: lineUuid,
      expected: expectedVersion,
      evaluation: evalRes.data.request,
      reason,
      plan: effectivePlan,
      notices: [...baseNotices],
      list: localCheck.normalizedText,
      column,
    });
    if (!built.ok) {
      setBusy(false);
      setStatusMsg(null);
      setErrorMsg(built.message);
      return;
    }

    setStatusMsg('Ejecutando piecePreview en servidor…');
    const prevRes = await postPiecePreviewCommand(built.command);
    setBusy(false);
    setStatusMsg(null);

    if (!prevRes.ok) {
      if ('error' in prevRes) {
        if (prevRes.error.securityBarrier) {
          onSecurityBarrier(prevRes.error);
          return;
        }
        if (prevRes.error.statusCode === 409) {
          setErrorMsg(prevRes.error.message);
          await onConflictReload();
          return;
        }
        if (prevRes.error.statusCode === 503 || prevRes.error.kind === 'network') {
          setOutagePendingCheck(true);
        }
        setErrorMsg(prevRes.error.message);
      }
      return;
    }

    if (prevRes.data.outcome !== 'OK') {
      setErrorMsg(`No se pudo previsualizar por evidencia en estado ${prevRes.data.outcome}.`);
      return;
    }

    const saveCheck = buildPieceSaveConfirmFromPreview(built.command, prevRes.data.confirm);
    if (!saveCheck.ok) {
      setErrorMsg(saveCheck.message);
      return;
    }

    setPreviewState({
      command: built.command,
      response: prevRes.data,
      saveBytes: saveCheck.bytes,
    });
  }

  async function handleConfirmSave() {
    if (busy || outagePendingCheck || !previewState) return;
    const builtSave = buildPieceSaveConfirmFromPreview(
      previewState.command,
      previewState.response.confirm,
    );
    if (!builtSave.ok) {
      setErrorMsg(builtSave.message);
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setStatusMsg('Confirmando guardado idéntico al cuerpo previsualizado…');

    const res = await postPieceSaveCommand(builtSave.command);
    setBusy(false);
    setStatusMsg(null);

    if (!res.ok) {
      if ('error' in res) {
        if (res.error.securityBarrier) {
          onSecurityBarrier(res.error);
          return;
        }
        if (res.error.statusCode === 409) {
          setPreviewState(null);
          setErrorMsg(
            'Conflicto (409): la huella `confirm` no coincide o cambió la versión en el servidor. Se invalidó la confirmación previa conservando tu lista.',
          );
          await onConflictReload();
          return;
        }
        if (res.error.statusCode === 503 || res.error.kind === 'network') {
          setOutagePendingCheck(true);
          setErrorMsg(res.error.message);
          return;
        }
        setErrorMsg(res.error.message);
      }
      return;
    }

    if (res.data.outcome !== 'OK') {
      setErrorMsg(`Confirmación detenida: evidencia devolvió ${res.data.outcome}.`);
      return;
    }

    await onSaved(res.data);
  }

  return (
    <ModalShell
      title={`Importar nombres o textos · ${lineLabel}`}
      subtitle={`Desde ordinal 1 hasta ${Math.min(lineQuantity, 500)} filas · máximo 4096 bytes UTF-8 en todo el JSON`}
      onClose={onClose}
      closeDisabled={busy}
    >
      <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-[var(--text-primary)]">
        <p className="font-semibold">Reglas del analizador del servidor</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
          Pega una fila por ordinal desde el 1 (ej. <code className="font-mono">María</code> o numeración continua <code className="font-mono">1. María</code>). Conserva acentos, comas y nombres repetidos sin dividir ni corregir ortografía. Si el JSON completo excede 4096 bytes, no se truncará.
        </p>
      </div>

      {availableColumns.length === 0 ? (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-3 text-[var(--tag-danger-ink)]"
        >
          La regla actual no habilita las columnas <code className="font-mono">name</code> ni{' '}
          <code className="font-mono">text</code> para importación masiva.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block font-semibold text-[var(--text-secondary)]">
              Columna destino
              <select
                value={column}
                onChange={(e) => {
                  setColumn(e.target.value as 'name' | 'text');
                  invalidatePreview();
                }}
                className="mt-1 h-[40px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-normal text-[var(--text-primary)]"
              >
                {availableColumns.map((c) => (
                  <option key={c} value={c}>
                    {getPieceFieldLabel(c)} ({c})
                  </option>
                ))}
              </select>
            </label>

            <label className="block font-semibold text-[var(--text-secondary)]">
              Motivo de importación (1–200)
              <input
                id="import-reason"
                type="text"
                maxLength={PIECE_MAX_REASON_CHARS}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  invalidatePreview();
                }}
                placeholder="Ej. Lista aprobada por el comprador"
                className="mt-1 h-[40px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-normal text-[var(--text-primary)]"
              />
            </label>
          </div>

          {basePlan.units && basePlan.units.length > 0 ? (
            <label className="flex cursor-pointer items-start gap-2 rounded-[7px] border border-[var(--alert-warning-text)] bg-[var(--tag-warning-bg)] px-3 py-2 text-[var(--tag-warning-ink)]">
              <input
                type="checkbox"
                checked={dropCollidingUnits}
                onChange={(e) => {
                  setDropCollidingUnits(e.target.checked);
                  invalidatePreview();
                }}
                className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
              />
              <span className="text-[11px]">
                El plan actual ya tiene {basePlan.units.length} excepciones individuales. Desmárcalo para mantenerlas intactas (protege contra sobrescritura y detectará colisión), o márcalo explícitamente si deseas reemplazar las unidades previas por esta lista manteniendo común y grupos.
              </span>
            </label>
          ) : null}

          <label className="block font-semibold text-[var(--text-secondary)]">
            Lista de nombres o textos
            <textarea
              id="import-names-textarea"
              rows={8}
              value={rawList}
              onChange={(e) => {
                setRawList(e.target.value);
                invalidatePreview();
              }}
              placeholder={'María\nJosé\nAna, Sofía'}
              className="mt-1 w-full rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 font-mono text-xs font-normal text-[var(--text-primary)]"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-[11px]">
            <span className="text-[var(--text-secondary)]">
              Filas detectadas:{' '}
              <strong className="text-[var(--text-primary)]">{localCheck.rowCount}</strong> /{' '}
              {lineQuantity}
              {localCheck.duplicates.length > 0
                ? ` · Duplicados locales (conservados): #${localCheck.duplicates.slice(0, 8).join(', #')}`
                : ''}
            </span>
            <span
              data-testid="import-json-bytes"
              className={
                localByteEstimate.previewBytes > CATALOG_MAX_BODY_BYTES
                  ? 'font-bold text-[var(--alert-danger-text)]'
                  : 'font-semibold text-[var(--text-primary)]'
              }
            >
              JSON preview: {localByteEstimate.previewBytes} / {CATALOG_MAX_BODY_BYTES} B · Guardado est.:{' '}
              {localByteEstimate.saveBytesEstimate} B
            </span>
          </div>
        </>
      )}

      {previewState ? (
        <section
          aria-label="Resultado de previsualización en servidor"
          className="space-y-2 rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)] p-3 text-[var(--accent-soft-ink)]"
        >
          <p className="font-bold">Vista previa verificada por el servidor</p>
          <p>
            Asignadas: <strong>{previewState.response.assigned}</strong> · Pendientes:{' '}
            <strong>{previewState.response.pending}</strong> · Bytes confirmados:{' '}
            <strong>{previewState.saveBytes}</strong> / {CATALOG_MAX_BODY_BYTES} B
          </p>
          {previewState.response.duplicates.length > 0 ? (
            <p className="font-medium">
              Advertencia de duplicados textuales del servidor (conservados sin fusionar): ordinales{' '}
              {previewState.response.duplicates.join(', ')}
            </p>
          ) : (
            <p>Sin repeticiones textuales reportadas por el servidor.</p>
          )}
          <p className="text-[11px] opacity-90">
            Al confirmar se enviará exactamente el cuerpo original previsualizado + huella criptográfica, sin sustituir el plan original por el expandido.
          </p>
        </section>
      ) : null}

      {statusMsg ? (
        <p role="status" className="text-xs font-medium text-[var(--accent-text)]">
          {statusMsg}
        </p>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-3 text-xs text-[var(--tag-danger-ink)]"
        >
          <p className="font-bold">{errorMsg}</p>
          {outagePendingCheck ? (
            <button
              type="button"
              onClick={async () => {
                await onConflictReload();
                setOutagePendingCheck(false);
              }}
              className="mt-2 inline-flex min-h-[36px] items-center rounded-[6px] border border-current bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)]"
            >
              Consultar estado vigente en servidor
            </button>
          ) : null}
        </div>
      ) : null}

      <footer className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          className="inline-flex min-h-[42px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)]"
        >
          Cerrar
        </button>
        {availableColumns.length > 0 ? (
          <>
            <button
              type="button"
              disabled={busy || outagePendingCheck}
              onClick={() => void handlePreview()}
              className="inline-flex min-h-[42px] items-center rounded-[7px] border border-[var(--accent)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-soft)] disabled:opacity-50"
            >
              {busy ? 'Procesando…' : 'Previsualizar en servidor'}
            </button>
            <button
              type="button"
              disabled={busy || outagePendingCheck || !previewState}
              onClick={() => void handleConfirmSave()}
              className="inline-flex min-h-[42px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              Confirmar importación
            </button>
          </>
        ) : null}
      </footer>
    </ModalShell>
  );
}

// =========================================================================
// 3. Diálogo independiente para requisitos de regla compartida (`pieceRequirements`)
// =========================================================================

export function SharedRequirementsDialog({
  sale,
  ruleUuid,
  currentVersion,
  currentRequirements,
  allowedFields,
  onSaved,
  onConflictReload,
  onSecurityBarrier,
  onClose,
}: {
  sale: string;
  ruleUuid: string;
  currentVersion: number;
  currentRequirements: { alternatives: string[][]; exclusions: string[][] } | null;
  allowedFields: readonly PieceFieldKey[];
  onSaved: () => Promise<void>;
  onConflictReload: () => Promise<void>;
  onSecurityBarrier: (err: CatalogClientError) => void;
  onClose: () => void;
}) {
  const [alternatives, setAlternatives] = useState<PieceFieldKey[][]>(() =>
    currentRequirements && currentRequirements.alternatives.length > 0
      ? currentRequirements.alternatives.map((g) =>
          g.filter((f): f is PieceFieldKey => allowedFields.includes(f as PieceFieldKey)),
        )
      : [[allowedFields[0] ?? 'phrase']],
  );
  const [exclusions, setExclusions] = useState<[PieceFieldKey, PieceFieldKey][]>(() =>
    currentRequirements
      ? currentRequirements.exclusions
          .filter(
            (p) =>
              p.length === 2 &&
              allowedFields.includes(p[0] as PieceFieldKey) &&
              allowedFields.includes(p[1] as PieceFieldKey),
          )
          .map((p) => [p[0] as PieceFieldKey, p[1] as PieceFieldKey])
      : [],
  );
  const [confirmSharedScope, setConfirmSharedScope] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function toggleAltField(altIdx: number, field: PieceFieldKey) {
    setAlternatives((prev) =>
      prev.map((group, idx) => {
        if (idx !== altIdx) return group;
        return group.includes(field) ? group.filter((k) => k !== field) : [...group, field];
      }),
    );
  }

  async function handleSubmit() {
    if (busy) return;
    if (!confirmSharedScope) {
      setErrorMsg('Confirma explícitamente que deseas actualizar la regla compartida entre ventas.');
      return;
    }
    const built = buildPieceRequirementsPayload({
      sale,
      rule: ruleUuid,
      expected: currentVersion,
      alternatives,
      exclusions,
      allowedFields,
    });
    if (!built.ok) {
      setErrorMsg(built.message);
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    const res = await postPieceRequirementsCommand(built.command);
    setBusy(false);

    if (!res.ok) {
      if ('error' in res) {
        if (res.error.securityBarrier) {
          onSecurityBarrier(res.error);
          return;
        }
        if (res.error.statusCode === 409) {
          setErrorMsg(res.error.message);
          await onConflictReload();
          return;
        }
        setErrorMsg(res.error.message);
      }
      return;
    }

    await onSaved();
  }

  return (
    <ModalShell
      title="Configurar requisitos de regla compartida"
      subtitle={`Regla ${ruleUuid.slice(0, 8)}… · versión esperada ${currentVersion}`}
      onClose={onClose}
      closeDisabled={busy}
    >
      <div
        role="alert"
        className="rounded-[8px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-3 text-[var(--tag-danger-ink)]"
      >
        <p className="font-bold">Advertencia crítica: alcance global sobre la regla de catálogo</p>
        <p className="mt-0.5 leading-relaxed">
          Esta operación modifica la configuración compartida de la regla (no solo la venta actual). Cualquier cambio afecta el cálculo de suficiencia y puede volver obsoletas evaluaciones previas.
        </p>
      </div>

      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-[var(--text-primary)]">
            Alternativas de cumplimiento ({alternatives.length}/{PIECE_REQ_MAX_ALTERNATIVES})
          </h3>
          {alternatives.length < PIECE_REQ_MAX_ALTERNATIVES ? (
            <button
              type="button"
              onClick={() => setAlternatives((prev) => [...prev, [allowedFields[0] ?? 'notes']])}
              className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold"
            >
              + Agregar alternativa
            </button>
          ) : null}
        </div>

        {alternatives.map((group, idx) => (
          <div
            key={idx}
            className="space-y-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-primary)]">
                Alternativa #{idx + 1} (todos los campos marcados son requeridos en este camino)
              </span>
              {alternatives.length > 1 ? (
                <button
                  type="button"
                  onClick={() => setAlternatives((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-[11px] font-semibold text-[var(--alert-danger-text)]"
                >
                  Quitar
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              {allowedFields.map((field) => {
                const selected = group.includes(field);
                return (
                  <button
                    key={field}
                    type="button"
                    onClick={() => toggleAltField(idx, field)}
                    className={`min-h-[34px] rounded-[6px] border px-2.5 text-xs font-semibold ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                    }`}
                  >
                    {getPieceFieldLabel(field)}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-[var(--text-primary)]">
            Pares de exclusión mutua ({exclusions.length}/{PIECE_REQ_MAX_EXCLUSIONS})
          </h3>
          {exclusions.length < PIECE_REQ_MAX_EXCLUSIONS && allowedFields.length >= 2 ? (
            <button
              type="button"
              onClick={() =>
                setExclusions((prev) => [...prev, [allowedFields[0], allowedFields[1]]])
              }
              className="inline-flex min-h-[34px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold"
            >
              + Agregar exclusión
            </button>
          ) : null}
        </div>
        {exclusions.map((pair, idx) => (
          <div key={idx} className="flex flex-wrap items-center gap-2">
            <select
              value={pair[0]}
              onChange={(e) => {
                const next = [...exclusions];
                next[idx] = [e.target.value as PieceFieldKey, pair[1]];
                setExclusions(next);
              }}
              className="h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
            >
              {allowedFields.map((f) => (
                <option key={f} value={f}>
                  {getPieceFieldLabel(f)}
                </option>
              ))}
            </select>
            <span className="text-[var(--text-secondary)]">excluye a</span>
            <select
              value={pair[1]}
              onChange={(e) => {
                const next = [...exclusions];
                next[idx] = [pair[0], e.target.value as PieceFieldKey];
                setExclusions(next);
              }}
              className="h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
            >
              {allowedFields.map((f) => (
                <option key={f} value={f}>
                  {getPieceFieldLabel(f)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setExclusions((prev) => prev.filter((_, i) => i !== idx))}
              className="text-[11px] font-semibold text-[var(--alert-danger-text)]"
            >
              Quitar
            </button>
          </div>
        ))}
      </section>

      <label className="flex cursor-pointer items-start gap-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
        <input
          type="checkbox"
          checked={confirmSharedScope}
          onChange={(e) => setConfirmSharedScope(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
        />
        <span className="text-[11px] font-medium text-[var(--text-primary)]">
          Entiendo que esta operación guarda una nueva versión de requisitos compartidos para toda la regla de catálogo, y no únicamente para la venta {sale}.
        </span>
      </label>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-3 text-xs font-semibold text-[var(--tag-danger-ink)]"
        >
          {errorMsg}
        </div>
      ) : null}

      <footer className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          className="inline-flex min-h-[42px] items-center rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSubmit()}
          className="inline-flex min-h-[42px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          {busy ? 'Guardando…' : 'Guardar requisitos compartidos'}
        </button>
      </footer>
    </ModalShell>
  );
}
