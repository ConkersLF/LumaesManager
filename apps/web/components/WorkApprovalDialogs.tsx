'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { getBoardApprovalMeta, getBoardWorkStageMeta } from '../lib/personalization-board-contract';
import { getPieceFieldLabel, PIECE_FIELD_KEYS, type PieceFieldKey } from '../lib/piece-editor-contract';
import {
  formatRangesListCompact,
  getWorkActionLabel,
  getWorkProblemReasonLabel,
  getWorkReviewResolutionMeta,
  summarizeWorkApplyCommandForAudit,
  WORK_PROBLEM_REASONS,
  WORK_REVIEW_RESOLUTIONS,
  type PendingWorkOperation,
  type WorkApplyCommand,
  type WorkApplyResponse,
  type WorkProblemReason,
  type WorkReviewResolution,
  type WorkStatusResponse,
} from '../lib/work-approval-contract';
import { CompactTag } from './StatusBadges';

export function WorkDialogShell({
  title,
  subtitle,
  closeDisabled,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  closeDisabled?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prevFocus =
      typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
    const panel = panelRef.current;
    const focusables = panel
      ? Array.from(
          panel.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]',
          ),
        )
      : [];
    focusables[0]?.focus();

    function handleKey(ev: KeyboardEvent) {
      if (ev.key === 'Escape' && !closeDisabled) {
        ev.preventDefault();
        onClose();
        return;
      }
      if (ev.key === 'Tab' && panel) {
        const list = Array.from(
          panel.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]',
          ),
        );
        if (list.length === 0) return;
        const first = list[0];
        const last = list[list.length - 1];
        if (ev.shiftKey && document.activeElement === first) {
          ev.preventDefault();
          last.focus();
        } else if (!ev.shiftKey && document.activeElement === last) {
          ev.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      prevFocus?.focus?.();
    };
  }, [closeDisabled, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5"
    >
      <div
        ref={panelRef}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs shadow-2xl sm:p-5 space-y-3.5"
      >
        <header className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[var(--text-primary)]">{title}</h2>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            disabled={closeDisabled}
            onClick={onClose}
            className="inline-flex min-h-[38px] shrink-0 items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
          >
            Cerrar
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

export function AssessmentSaveConfirmDialog({
  sale,
  statusLabel,
  fingerprint,
  eligible,
  sufficient,
  busy,
  onConfirm,
  onClose,
}: {
  sale: string;
  statusLabel: string;
  fingerprint: string;
  eligible: number;
  sufficient: number;
  busy: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [checked, setChecked] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  return (
    <WorkDialogShell
      title="Guardar evaluación de suficiencia"
      subtitle={`Venta ${sale} · ${sufficient}/${eligible} unidades suficientes`}
      closeDisabled={busy}
      onClose={onClose}
    >
      <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 space-y-1.5">
        <p className="font-semibold text-[var(--text-primary)]">
          Estado evaluado en vista previa: {statusLabel}
        </p>
        <p className="text-[var(--text-secondary)]">
          Se persistirá una instantánea de evaluación vinculada exclusivamente a esta huella criptográfica ({fingerprint.slice(0, 12)}…). Guardar la evaluación no aprueba instrucciones ni libera trabajo a producción.
        </p>
      </div>

      <label className="flex cursor-pointer items-start gap-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => {
            setChecked(e.target.checked);
            setLocalError(null);
          }}
          className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
        />
        <span className="text-[11px] font-medium text-[var(--text-primary)]">
          Confirmo persistir la evaluación vigente de la venta {sale} sin ejecutar aprobación automática.
        </span>
      </label>

      {localError ? (
        <p role="alert" className="text-xs font-semibold text-[var(--alert-danger-text)]">
          {localError}
        </p>
      ) : null}

      <footer className="flex flex-wrap justify-end gap-2 pt-1">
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
          onClick={() => {
            if (!checked) {
              setLocalError('Marca la casilla para confirmar el guardado de evaluación.');
              return;
            }
            void onConfirm();
          }}
          className="inline-flex min-h-[42px] items-center rounded-[7px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          {busy ? 'Guardando evaluación…' : 'Confirmar guardar evaluación'}
        </button>
      </footer>
    </WorkDialogShell>
  );
}

export type WorkModalRequest =
  | { type: 'REVIEW'; notice: string; currentResolution: string | null; isLinkedInInstructions: boolean }
  | { type: 'APPROVE'; requireRestart: boolean; eligibleCount: number }
  | { type: 'RELEASE'; eligibleCount: number }
  | { type: 'SUSPEND'; priorReleasedCount: number }
  | {
      type: 'REJECT' | 'CORRECT';
      lines: { line: string; label: string; quantity: number }[];
      preselectedLine?: string | null;
      preselectedRanges?: [number, number][];
      preselectedCount?: number;
    }
  | {
      type: 'PREPARE';
      line: string;
      lineLabel: string;
      lineQuantity: number;
      ranges: [number, number][];
      count: number;
      estimatedBytes: number;
    };

export function WorkActionConfirmDialog({
  sale,
  modal,
  expectedVersion,
  editorHref,
  busy,
  onSubmitReview,
  onSubmitApprove,
  onSubmitRelease,
  onSubmitSuspend,
  onSubmitProblem,
  onSubmitPrepare,
  onClose,
}: {
  sale: string;
  modal: WorkModalRequest;
  expectedVersion: number;
  editorHref: string;
  busy: boolean;
  onSubmitReview: (notice: string, resolution: WorkReviewResolution) => Promise<void>;
  onSubmitApprove: (restartConfirmed: boolean) => Promise<void>;
  onSubmitRelease: () => Promise<void>;
  onSubmitSuspend: (reason: WorkProblemReason) => Promise<void>;
  onSubmitProblem: (params: {
    action: 'REJECT' | 'CORRECT';
    reason: WorkProblemReason;
    fields: PieceFieldKey[];
    line?: string;
    lineQuantity?: number;
    ranges?: [number, number][];
    count?: number;
  }) => Promise<void>;
  onSubmitPrepare: () => Promise<void>;
  onClose: () => void;
}) {
  const [agree, setAgree] = useState(false);
  const [restartAgree, setRestartAgree] = useState(false);
  const [resolution, setResolution] = useState<WorkReviewResolution>('UNCHANGED');
  const [problemReason, setProblemReason] = useState<WorkProblemReason>('WRONG_TEXT');
  const [selectedFields, setSelectedFields] = useState<PieceFieldKey[]>(['phrase']);
  const [scopeMode, setScopeMode] = useState<'order' | 'line'>(
    modal.type === 'REJECT' || modal.type === 'CORRECT'
      ? modal.preselectedLine && modal.preselectedRanges && modal.preselectedRanges.length > 0
        ? 'line'
        : 'order'
      : 'order',
  );
  const [selectedLineId, setSelectedLineId] = useState<string>(
    modal.type === 'REJECT' || modal.type === 'CORRECT'
      ? modal.preselectedLine ?? modal.lines[0]?.line ?? ''
      : '',
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const titles: Record<WorkModalRequest['type'], string> = {
    REVIEW: 'Registrar revisión administrativa de mensaje',
    APPROVE: 'Aprobar instrucciones de la venta',
    RELEASE: 'Liberar trabajo a preparación',
    SUSPEND: 'Suspender liberación completa',
    REJECT: 'Rechazar instrucciones administrativas',
    CORRECT: 'Solicitar corrección local de instrucciones',
    PREPARE: 'Registrar preparación de piezas (PENDING → PREPARED)',
  };

  function toggleField(field: PieceFieldKey) {
    setLocalError(null);
    setSelectedFields((prev) =>
      prev.includes(field) ? prev.filter((k) => k !== field) : [...prev, field].slice(0, 8),
    );
  }

  async function handleConfirmClick() {
    setLocalError(null);
    if (!agree) {
      setLocalError('Confirma explícitamente el alcance de esta acción antes de enviarla.');
      return;
    }
    if (modal.type === 'REVIEW') {
      if (resolution === 'INCORPORATED' && !modal.isLinkedInInstructions) {
        setLocalError(
          'El aviso seleccionado aún no aparece vinculado en la revisión vigente de instrucciones (UI v16). Edita y guarda el plan vinculando este aviso primero, o selecciona otra resolución.',
        );
        return;
      }
      await onSubmitReview(modal.notice, resolution);
      return;
    }
    if (modal.type === 'APPROVE') {
      if (modal.requireRestart && !restartAgree) {
        setLocalError(
          'Existe una liberación previa; debes aceptar obligatoriamente el reinicio integral (restart=true).',
        );
        return;
      }
      await onSubmitApprove(modal.requireRestart ? restartAgree : false);
      return;
    }
    if (modal.type === 'RELEASE') {
      await onSubmitRelease();
      return;
    }
    if (modal.type === 'SUSPEND') {
      await onSubmitSuspend(problemReason);
      return;
    }
    if (modal.type === 'REJECT' || modal.type === 'CORRECT') {
      if (selectedFields.length < 1 || selectedFields.length > 8) {
        setLocalError('Selecciona entre 1 y 8 campos de personalización afectados (PieceFields).');
        return;
      }
      if (scopeMode === 'line') {
        const lineMeta = modal.lines.find((l) => l.line === selectedLineId);
        if (!lineMeta || !modal.preselectedRanges || modal.preselectedRanges.length === 0 || !modal.preselectedCount) {
          setLocalError(
            'Para acotar a ordinales selecciona primero los rangos en la línea o cambia el alcance a orden completa.',
          );
          return;
        }
        await onSubmitProblem({
          action: modal.type,
          reason: problemReason,
          fields: selectedFields,
          line: lineMeta.line,
          lineQuantity: lineMeta.quantity,
          ranges: modal.preselectedRanges,
          count: modal.preselectedCount,
        });
        return;
      }
      await onSubmitProblem({
        action: modal.type,
        reason: problemReason,
        fields: selectedFields,
      });
      return;
    }
    if (modal.type === 'PREPARE') {
      await onSubmitPrepare();
    }
  }

  return (
    <WorkDialogShell
      title={titles[modal.type]}
      subtitle={`Venta ${sale} · versión workStatus esperada ${expectedVersion}`}
      closeDisabled={busy}
      onClose={onClose}
    >
      {modal.type === 'REVIEW' ? (
        <div className="space-y-3">
          <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
            <p className="font-semibold text-[var(--text-primary)]">
              Aviso {modal.notice.slice(0, 8)}… · vinculado en instrucciones vigentes:{' '}
              {modal.isLinkedInInstructions ? 'Sí' : 'No'}
            </p>
            <p className="mt-0.5 text-[var(--text-secondary)]">
              Esta resolución se aplica localmente en custodia. No marca el mensaje como leído en Mercado Libre ni responde al comprador.
            </p>
          </div>
          <div>
            <label htmlFor="review-resolution-select" className="mb-1 block font-semibold">
              Resolución cerrada de mensaje
            </label>
            <select
              id="review-resolution-select"
              value={resolution}
              onChange={(e) => {
                setResolution(e.target.value as WorkReviewResolution);
                setLocalError(null);
              }}
              className="h-[40px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs"
            >
              {WORK_REVIEW_RESOLUTIONS.map((r) => (
                <option key={r} value={r}>
                  {getWorkReviewResolutionMeta(r).label}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
              {getWorkReviewResolutionMeta(resolution).description}
            </p>
          </div>
          {!modal.isLinkedInInstructions && resolution === 'INCORPORATED' ? (
            <div className="rounded-[7px] border border-[var(--alert-warning-text)] bg-[var(--tag-warning-bg)] p-2.5 text-[11px] text-[var(--tag-warning-ink)]">
              Para registrar <strong>INCORPORATED</strong>, primero vincula este aviso al guardar la revisión en{' '}
              <Link href={editorHref} className="font-bold underline">
                Instrucciones (UI v16)
              </Link>
              .
            </div>
          ) : null}
        </div>
      ) : null}

      {modal.type === 'APPROVE' ? (
        <div className="space-y-2.5">
          <div className="rounded-[8px] border border-[var(--alert-warning-text)] bg-[var(--tag-warning-bg)] p-3 text-[var(--tag-warning-ink)]">
            <p className="font-bold">Alcance de la confirmación humana (reason: CHECKED, human: true)</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              <li>Verifiqué nombres, acentos, fechas, frases, distribución, diseños y correspondencia por pieza en las {modal.eligibleCount} unidades elegibles.</li>
              <li>Esta aprobación administrativa no certifica aprobación gráfica del comprador ni libera automáticamente a taller (requiere RELEASE independiente).</li>
            </ul>
          </div>
          {modal.requireRestart ? (
            <div
              role="alert"
              className="rounded-[8px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-3 text-[var(--tag-danger-ink)] space-y-2"
            >
              <p className="font-bold">Reinicio integral obligatorio (restart=true)</p>
              <p>
                Existe una liberación anterior para esta venta. Su autorización previa ya no continúa vigente; al reaprobar y liberar nuevamente:
              </p>
              <ul className="list-disc space-y-0.5 pl-4">
                <li>Las unidades comenzarán otra vez en PENDING con intento 1.</li>
                <li>El historial físico previo se conserva intacto, pero no se trasladan ni suman verificaciones anteriores.</li>
                <li>Un reinicio administrativo no deshace un grabado ya realizado físicamente.</li>
              </ul>
              <label className="flex cursor-pointer items-start gap-2 rounded-[6px] border border-current/25 bg-[var(--bg-surface)] px-2.5 py-2 text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={restartAgree}
                  onChange={(e) => {
                    setRestartAgree(e.target.checked);
                    setLocalError(null);
                  }}
                  className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                />
                <span className="text-[11px] font-semibold">
                  Acepto el reinicio integral (restart=true) y comprendo que requerirá nueva liberación independiente.
                </span>
              </label>
            </div>
          ) : null}
        </div>
      ) : null}

      {modal.type === 'RELEASE' ? (
        <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 space-y-1">
          <p className="font-bold text-[var(--text-primary)]">
            Liberación independiente sobre {modal.eligibleCount} unidades elegibles
          </p>
          <p className="text-[var(--text-secondary)]">
            Autoriza pasar la venta completa a etapa de preparación local sin iniciar trabajo físico de grabado ni emitir mensajes. Envía exclusivamente reason=CHECKED (sin flag human).
          </p>
        </div>
      ) : null}

      {modal.type === 'SUSPEND' ? (
        <div className="space-y-2.5">
          <div
            role="alert"
            className="rounded-[8px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-3 text-[var(--tag-danger-ink)]"
          >
            <p className="font-bold">Suspensión global de la liberación actual</p>
            <p className="mt-0.5">
              Afecta a la liberación completa (incluidas las {modal.priorReleasedCount} piezas liberadas). Conserva íntegramente el historial y estados físicos registrados, impide nuevas preparaciones y no admite reanudación automática ni recuperación selectiva.
            </p>
          </div>
          <div>
            <label htmlFor="suspend-reason-select" className="mb-1 block font-semibold">
              Motivo codificado de suspensión
            </label>
            <select
              id="suspend-reason-select"
              value={problemReason}
              onChange={(e) => setProblemReason(e.target.value as WorkProblemReason)}
              className="h-[40px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs"
            >
              {WORK_PROBLEM_REASONS.map((r) => (
                <option key={r} value={r}>
                  {getWorkProblemReasonLabel(r)}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : null}

      {modal.type === 'REJECT' || modal.type === 'CORRECT' ? (
        <div className="space-y-3">
          <div className="rounded-[8px] border border-[var(--alert-warning-text)] bg-[var(--tag-warning-bg)] p-2.5 text-[var(--tag-warning-ink)]">
            Para volver a aprobar posteriormente, deberás guardar una nueva revisión de instrucciones en UI v16. Esta acción no envía mensajes ni crea observaciones libres al comprador.
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="problem-reason-select" className="mb-1 block font-semibold">
                Motivo codificado
              </label>
              <select
                id="problem-reason-select"
                value={problemReason}
                onChange={(e) => setProblemReason(e.target.value as WorkProblemReason)}
                className="h-[40px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs"
              >
                {WORK_PROBLEM_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {getWorkProblemReasonLabel(r)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="problem-scope-select" className="mb-1 block font-semibold">
                Alcance del señalamiento
              </label>
              <select
                id="problem-scope-select"
                value={scopeMode}
                onChange={(e) => setScopeMode(e.target.value === 'line' ? 'line' : 'order')}
                className="h-[40px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs"
              >
                <option value="order">Orden completa</option>
                {modal.preselectedLine && modal.preselectedRanges && modal.preselectedRanges.length > 0 ? (
                  <option value="line">
                    Línea y rangos seleccionados ({modal.preselectedCount} pzas: {formatRangesListCompact(modal.preselectedRanges)})
                  </option>
                ) : null}
              </select>
            </div>
          </div>

          {scopeMode === 'line' && modal.lines.length > 0 ? (
            <div>
              <label htmlFor="problem-line-select" className="mb-1 block font-semibold">
                Línea delimitada
              </label>
              <select
                id="problem-line-select"
                value={selectedLineId}
                onChange={(e) => setSelectedLineId(e.target.value)}
                className="h-[38px] w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs"
              >
                {modal.lines.map((l) => (
                  <option key={l.line} value={l.line}>
                    {l.label} ({l.quantity} u.)
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div>
            <p className="mb-1.5 font-semibold text-[var(--text-primary)]">
              Campos afectados (PieceFields: elige entre 1 y 8)
            </p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {PIECE_FIELD_KEYS.map((key) => {
                const selected = selectedFields.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleField(key)}
                    className={`min-h-[36px] rounded-[6px] border px-2 text-left text-[11px] font-semibold ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    }`}
                  >
                    {getPieceFieldLabel(key)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {modal.type === 'PREPARE' ? (
        <div className="space-y-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
          <p className="font-bold text-[var(--text-primary)]">
            Resumen atómico de lote · {modal.lineLabel}
          </p>
          <p>
            Cantidad exacta: <strong>{modal.count}</strong> de {modal.lineQuantity} unidades de esta línea
          </p>
          <p className="font-mono text-[11px]">
            Rangos inclusivos: {formatRangesListCompact(modal.ranges)}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Tamaño JSON estimado: {modal.estimatedBytes} / 4096 B UTF-8 · Transición permitida: PENDING → PREPARED (validación atómica en servidor).
          </p>
        </div>
      ) : null}

      <label className="flex cursor-pointer items-start gap-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5">
        <input
          type="checkbox"
          checked={agree}
          onChange={(e) => {
            setAgree(e.target.checked);
            setLocalError(null);
          }}
          className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
        />
        <span className="text-[11px] font-medium text-[var(--text-primary)]">
          Confirmo ejecutar exactamente esta operación local con control de versión vigente ({expectedVersion}) e identificador idempotente único.
        </span>
      </label>

      {localError ? (
        <p role="alert" className="text-xs font-semibold text-[var(--alert-danger-text)]">
          {localError}
        </p>
      ) : null}

      <footer className="flex flex-wrap justify-end gap-2 pt-1">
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
          onClick={() => void handleConfirmClick()}
          className={`inline-flex min-h-[42px] items-center rounded-[7px] px-4 text-xs font-semibold disabled:opacity-50 ${
            modal.type === 'REJECT' || modal.type === 'SUSPEND'
              ? 'border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] text-[var(--tag-danger-ink)] hover:opacity-90'
              : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]'
          }`}
        >
          {busy ? 'Procesando…' : `Confirmar ${getWorkActionLabel(modal.type).toLowerCase()}`}
        </button>
      </footer>
    </WorkDialogShell>
  );
}

export function WorkRecoveryAlertBanner({
  pending,
  lastReceipt,
  currentStatus,
  busy,
  onRefreshStatusAndHistory,
  onExactReplay,
  onDiscardPending,
}: {
  pending: PendingWorkOperation | null;
  lastReceipt: WorkApplyResponse | null;
  currentStatus: WorkStatusResponse | null;
  busy: boolean;
  onRefreshStatusAndHistory: () => Promise<void>;
  onExactReplay: (command: WorkApplyCommand) => Promise<void>;
  onDiscardPending: () => void;
}) {
  const [confirmExactReplay, setConfirmExactReplay] = useState(false);

  if (!pending && !lastReceipt) return null;

  if (!pending && lastReceipt) {
    return (
      <div
        role="status"
        data-testid="work-apply-receipt"
        className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-2.5 text-xs text-[var(--accent-soft-ink)]"
      >
        <div className="space-y-0.5">
          <p className="font-bold">
            Recibo registrado: {getWorkActionLabel(lastReceipt.action)} · versión evento #{lastReceipt.version} ·{' '}
            {lastReceipt.replay ? 'replay=true (repetición idempotente)' : 'replay=false (evento nuevo)'}
          </p>
          <p className="text-[11px] opacity-90">
            Un recibo acredita el evento registrado, no autoriza automáticamente acciones posteriores (se reconsultó workStatus).
          </p>
        </div>
        <CompactTag label={`v${lastReceipt.version}`} tone="success" />
      </div>
    );
  }

  if (!pending) return null;

  const is503 = pending.outcome === 'uncertain_503';
  const is409 = pending.outcome === 'conflict_409';
  if (!is503 && !is409) return null;

  const refreshState = pending.serverRefreshState ?? 'idle';
  const isReloadingServer = refreshState === 'loading';
  const isReloadError = refreshState === 'error';
  const showFreshServerState =
    Boolean(currentStatus) && refreshState === 'fresh';
  const canDiscardPending = showFreshServerState;

  const currentApprovalLabel = showFreshServerState && currentStatus
    ? getBoardApprovalMeta(currentStatus.approval).label
    : '—';
  const currentStageLabel = showFreshServerState && currentStatus
    ? getBoardWorkStageMeta(currentStatus.stage).label
    : '—';

  const statusTagLabel = is503
    ? 'HTTP 503 · Bloqueado'
    : isReloadingServer
      ? 'HTTP 409 · Consultando…'
      : isReloadError
        ? 'HTTP 409 · Error de consulta'
        : 'HTTP 409 · Reconciliar';

  return (
    <section
      role="alert"
      data-testid={is503 ? 'work-recovery-503' : 'work-recovery-409'}
      className="space-y-3 rounded-[9px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-4 text-xs text-[var(--tag-danger-ink)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-sm font-bold">
            {is503
              ? 'Respuesta incierta / indisponibilidad temporal (HTTP 503): no se confirmó si el servidor procesó el intento'
              : 'Conflicto de estado o versión (HTTP 409): el servidor rechazó esta propuesta'}
          </p>
          <p>{pending.errorMessage}</p>
        </div>
        <CompactTag label={statusTagLabel} tone="danger" showDot />
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="rounded-[7px] border border-current/25 bg-[var(--bg-surface)] p-3 text-[11px] text-[var(--text-primary)]">
          <p className="font-bold">Intento original conservado en memoria (sin regenerar UUID)</p>
          <ul className="mt-1 space-y-0.5 text-[var(--text-secondary)]">
            {summarizeWorkApplyCommandForAudit(pending.command).map((line) => (
              <li key={line} className="break-all">
                {line}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[7px] border border-current/25 bg-[var(--bg-surface)] p-3 text-[11px] text-[var(--text-primary)]">
          <p className="font-bold">Estado vigente observado en servidor</p>
          {isReloadingServer ? (
            <div data-testid="work-recovery-loading" className="mt-1 space-y-1 text-[var(--text-secondary)]">
              <p className="font-semibold text-[var(--text-primary)]">
                Consultando estado vigente en servidor…
              </p>
              <p>
                Esperando respuesta fresca y validada de workStatus e historial antes de mostrar el comparativo o habilitar acciones.
              </p>
            </div>
          ) : isReloadError ? (
            <div data-testid="work-recovery-reload-error" className="mt-1 space-y-1 text-[var(--alert-danger-text)]">
              <p className="font-semibold">
                No se pudo validar el estado vigente del servidor.
              </p>
              <p>{pending.serverRefreshError ?? 'Error al recargar workStatus.'}</p>
              <p className="text-[var(--text-secondary)]">
                No se muestra la lectura previa como vigente ni se habilitan acciones hasta obtener una consulta fresca.
              </p>
            </div>
          ) : showFreshServerState && currentStatus ? (
            <ul data-testid="work-recovery-fresh" className="mt-1 space-y-0.5 text-[var(--text-secondary)]">
              <li>Versión workStatus: {currentStatus.version}</li>
              <li>Aprobación: {currentApprovalLabel} ({currentStatus.approval})</li>
              <li>Etapa: {currentStageLabel} ({currentStatus.stage})</li>
              <li>Aprobadas / liberadas: {currentStatus.approved} / {currentStatus.released}</li>
              <li>
                {is503
                  ? 'Si ya aparece tu evento en historial o cambió versión, NO es necesario reenviar; el mismo cuerpo con este UUID devolvería replay=true si ya se aplicó.'
                  : 'Lectura fresca validada. Se conservó tu propuesta original por separado sin actualizar expected ni fingerprint silenciosamente.'}
              </li>
            </ul>
          ) : (
            <p className="mt-1 text-[var(--text-secondary)]">
              Consulta el estado e historial vigente en el servidor antes de tomar una decisión.
            </p>
          )}
        </div>
      </div>

      {is503 ? (
        <label className="flex cursor-pointer items-start gap-2 rounded-[6px] border border-current/25 bg-[var(--bg-surface)] px-3 py-2 text-[var(--text-primary)]">
          <input
            type="checkbox"
            checked={confirmExactReplay}
            onChange={(e) => setConfirmExactReplay(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
          />
          <span className="text-[11px] font-medium">
            Ya consulté el estado e historial vigentes y deseo reenviar exactamente este mismo intento idéntico (conservando request UUID {pending.command.request}).
          </span>
        </label>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy || isReloadingServer}
          onClick={() => void onRefreshStatusAndHistory()}
          className="inline-flex min-h-[38px] items-center rounded-[6px] border border-current bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
        >
          {isReloadingServer
            ? 'Consultando servidor…'
            : isReloadError
              ? 'Reintentar consulta en servidor'
              : 'Consultar estado e historial en servidor'}
        </button>

        {is503 ? (
          <button
            type="button"
            disabled={busy || !confirmExactReplay}
            onClick={() => void onExactReplay(pending.command)}
            className="inline-flex min-h-[38px] items-center rounded-[6px] bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-50"
          >
            Reenviar exactamente el mismo intento (mismo UUID)
          </button>
        ) : null}

        <button
          type="button"
          disabled={busy || !canDiscardPending}
          onClick={() => {
            setConfirmExactReplay(false);
            onDiscardPending();
          }}
          className="inline-flex min-h-[38px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50"
        >
          {is409 ? 'Descartar propuesta obsoleta y reevaluar' : 'Descartar intento incierto'}
        </button>
      </div>
    </section>
  );
}
