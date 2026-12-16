'use client';

import { useEffect, useState } from 'react';
import { WORK_PROBLEM_REASONS } from '../lib/work-approval-contract';
import {
  buildProductionBatchProblemCommand,
  buildProductionBatchProgressCommand,
  buildWorkFinishCommand,
  buildWorkSuspendCommand,
  formatRangesListCompact,
  getProductionActionDescription,
  getWorkActionLabel,
  getWorkProblemReasonLabel,
  type ProductionAllAction,
  type ProductionBatchProblemAction,
  type ProductionBatchProgressAction,
  type ProductionSelectionDiagnostic,
  type WorkApplyCommand,
  type WorkProblemReason,
} from '../lib/work-production-contract';
import { CompactTag } from './StatusBadges';
import { WorkDialogShell } from './WorkApprovalDialogs';

export type ProductionModalRequest =
  | {
      kind: 'batch_progress';
      action: ProductionBatchProgressAction;
      sale: string;
      line: string;
      lineLabel: string;
      lineQuantity: number;
      ranges: [number, number][];
      count: number;
      expectedVersion: number;
      fingerprint: string;
      requestUuid: string;
      diagnostic: ProductionSelectionDiagnostic;
    }
  | {
      kind: 'batch_problem';
      action: ProductionBatchProblemAction;
      sale: string;
      line: string;
      lineLabel: string;
      lineQuantity: number;
      ranges: [number, number][];
      count: number;
      expectedVersion: number;
      fingerprint: string;
      requestUuid: string;
      diagnostic: ProductionSelectionDiagnostic;
    }
  | {
      kind: 'whole_finish';
      action: 'FINISH';
      sale: string;
      expectedVersion: number;
      fingerprint: string;
      requestUuid: string;
      eligibleTotal: number;
      releasedTotal: number;
      qualityApprovedCount: number;
    }
  | {
      kind: 'whole_suspend';
      action: 'SUSPEND';
      sale: string;
      expectedVersion: number;
      fingerprint: string;
      requestUuid: string;
    };

function actionTone(action: ProductionAllAction): 'info' | 'success' | 'warning' | 'danger' {
  switch (action) {
    case 'VERIFY':
    case 'FINISH':
      return 'success';
    case 'FAIL':
    case 'INCIDENT':
    case 'SUSPEND':
      return 'danger';
    case 'REPLACE':
      return 'warning';
    case 'START':
    case 'ENGRAVE':
      return 'info';
  }
}

export function ProductionActionConfirmDialog({
  request,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  request: ProductionModalRequest | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (command: WorkApplyCommand, targetSummary: string) => Promise<void>;
}) {
  const [reason, setReason] = useState<WorkProblemReason>('WRONG_TEXT');

  useEffect(() => {
    setReason('WRONG_TEXT');
  }, [request?.requestUuid, request?.action]);

  if (!request) return null;

  const isBatchProgress = request.kind === 'batch_progress';
  const isBatchProblem = request.kind === 'batch_problem';
  const isFinish = request.kind === 'whole_finish';
  const isSuspend = request.kind === 'whole_suspend';

  const needsClosedReason = isBatchProblem || isSuspend;

  const built = isBatchProgress
    ? buildProductionBatchProgressCommand({
        sale: request.sale,
        action: request.action,
        line: request.line,
        lineQuantity: request.lineQuantity,
        ranges: request.ranges,
        count: request.count,
        expectedVersion: request.expectedVersion,
        fingerprint: request.fingerprint,
        requestUuid: request.requestUuid,
      })
    : isBatchProblem
      ? buildProductionBatchProblemCommand({
          sale: request.sale,
          action: request.action,
          reason,
          line: request.line,
          lineQuantity: request.lineQuantity,
          ranges: request.ranges,
          count: request.count,
          expectedVersion: request.expectedVersion,
          fingerprint: request.fingerprint,
          requestUuid: request.requestUuid,
        })
      : isFinish
        ? buildWorkFinishCommand({
            sale: request.sale,
            expectedVersion: request.expectedVersion,
            fingerprint: request.fingerprint,
            requestUuid: request.requestUuid,
          })
        : buildWorkSuspendCommand({
            sale: request.sale,
            reason,
            expectedVersion: request.expectedVersion,
            fingerprint: request.fingerprint,
            requestUuid: request.requestUuid,
          });

  const actionLabel = getWorkActionLabel(request.action);
  const rangesText =
    isBatchProgress || isBatchProblem ? formatRangesListCompact(request.ranges) : null;
  const targetSummary =
    isBatchProgress || isBatchProblem
      ? `${request.lineLabel} · ${rangesText} (${request.count} pza${request.count === 1 ? '' : 's'})`
      : `Liberación completa venta ${request.sale}`;

  const diagnostic = isBatchProgress || isBatchProblem ? request.diagnostic : null;

  return (
    <WorkDialogShell
      title={`Confirmar: ${actionLabel}`}
      subtitle={`Venta ${request.sale} · Operación autorizada POST /api/admin/catalog`}
      closeDisabled={busy}
      onClose={onClose}
    >
      <div className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <CompactTag label={actionLabel} tone={actionTone(request.action)} showDot />
          <span className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            {isBatchProgress || isBatchProblem
              ? `Lote: ${rangesText} (${request.count})`
              : 'Alcance: liberación completa'}
          </span>
          {!needsClosedReason ? (
            <span className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
              reason: CHECKED
            </span>
          ) : null}
        </div>

        <p className="text-[var(--text-secondary)]">
          {getProductionActionDescription(request.action)}
        </p>

        {request.action === 'ENGRAVE' ? (
          <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-[11px] text-[var(--text-primary)]">
            <strong>Regla de calidad:</strong> registrar grabado coloca la(s) pieza(s) en{' '}
            <code className="font-mono">ENGRAVED</code> y deja{' '}
            <strong>pendiente</strong> su verificación explícita (
            <code className="font-mono">VERIFY</code>).
          </div>
        ) : null}

        {request.action === 'REPLACE' ? (
          <div className="rounded-[7px] border border-[var(--alert-warning-text)] bg-[var(--tag-warning-bg)] p-2.5 text-[11px] text-[var(--tag-warning-ink)]">
            <strong>Reposición (+1 intento):</strong> devuelve las piezas seleccionadas de{' '}
            <code className="font-mono">INCIDENT</code> a{' '}
            <code className="font-mono">PENDING</code>. Conserva la cantidad comercial original y
            después requerirá preparar (PREPARE) en Aprobación y preparación antes de iniciar taller.
          </div>
        ) : null}

        {isFinish ? (
          <div className="rounded-[7px] border border-[var(--accent)] bg-[var(--accent-soft)] p-3 text-[11px] text-[var(--accent-soft-ink)]">
            <p className="font-bold">Verificación previa de cierre completo</p>
            <p className="mt-1">
              Liberadas: {request.releasedTotal} / {request.eligibleTotal} · Calidad aprobada:{' '}
              {request.qualityApprovedCount} / {request.eligibleTotal}. Al confirmar se emitirá{' '}
              <code className="font-mono">FINISH</code> sin parámetros de línea ni rangos, y la
              liberación pasará a <code className="font-mono">COMPLETED</code>.
            </p>
          </div>
        ) : null}

        {diagnostic && diagnostic.incompatibleVisible.length > 0 ? (
          <div
            data-testid="production-mixed-selection-warning"
            className="rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-2.5 text-[11px] text-[var(--tag-danger-ink)]"
          >
            <p className="font-bold">
              Advertencia: en la página visible hay {diagnostic.incompatibleVisible.length}{' '}
              pieza(s) incompatibles con {request.action}
            </p>
            <p className="mt-0.5">
              Piezas observadas con otro estado:{' '}
              {diagnostic.incompatibleVisible
                .slice(0, 8)
                .map((x) => `#${x.piece} (${x.effective})`)
                .join(', ')}
              {diagnostic.incompatibleVisible.length > 8 ? '…' : ''}. El servidor rechazará
              atómicamente todo el lote si alguna unidad del rango no es elegible.
            </p>
          </div>
        ) : null}

        {diagnostic && diagnostic.outOfPageSelected > 0 ? (
          <p className="text-[11px] text-[var(--text-secondary)]">
            Nota: {diagnostic.outOfPageSelected} ordinal(es) seleccionados corresponden a otra
            página de unidades no cargada actualmente; el servidor validará cada unidad
            atómicamente al aplicar.
          </p>
        ) : null}

        {needsClosedReason ? (
          <div className="space-y-1.5">
            <label
              htmlFor="production-problem-reason"
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              Motivo cerrado del contrato (sin texto libre ni suposiciones)
            </label>
            <select
              id="production-problem-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as WorkProblemReason)}
              className="w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            >
              {WORK_PROBLEM_REASONS.map((r) => (
                <option key={r} value={r}>
                  {getWorkProblemReasonLabel(r)} ({r})
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-[11px] text-[var(--text-secondary)]">
          <p className="font-semibold text-[var(--text-primary)]">
            Parámetros de concurrencia e idempotencia
          </p>
          <ul className="mt-1 space-y-0.5 break-all">
            <li>Objetivo: {targetSummary}</li>
            <li>Versión esperada (expected): {request.expectedVersion}</li>
            <li>Huella (fingerprint): {request.fingerprint}</li>
            <li>UUID fijo (request): {request.requestUuid}</li>
            {built.ok ? <li>Tamaño payload: {built.bytes} / 4096 B</li> : null}
          </ul>
        </div>

        {!built.ok ? (
          <div
            role="alert"
            className="rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-2.5 text-[11px] font-medium text-[var(--tag-danger-ink)]"
          >
            {built.message}
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="rounded-[7px] border border-[var(--alert-danger-text)] bg-[var(--tag-danger-bg)] p-2.5 text-[11px] font-medium text-[var(--tag-danger-ink)]"
          >
            {error}
          </div>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="inline-flex min-h-[38px] items-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={busy || !built.ok}
            data-testid="production-confirm-submit"
            onClick={() => {
              if (!built.ok) return;
              void onConfirm(built.command, targetSummary);
            }}
            className="inline-flex min-h-[38px] items-center rounded-[6px] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            {busy ? 'Aplicando en servidor…' : `Confirmar ${actionLabel}`}
          </button>
        </div>
      </div>
    </WorkDialogShell>
  );
}
