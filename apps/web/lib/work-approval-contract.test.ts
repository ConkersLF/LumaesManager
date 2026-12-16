import { describe, expect, it } from 'vitest';
import {
  buildAssessmentSaveCommand,
  buildWorkApproveCommand,
  buildWorkPrepareCommand,
  buildWorkPrepareRangesFromOrdinals,
  buildWorkProblemCommand,
  buildWorkReleaseCommand,
  buildWorkReviewCommand,
  decodeWorkApplyPayloadText,
  decodeWorkStatusPayloadText,
  evaluateApprovalWorkflowEligibility,
  formatRangesListCompact,
  parseWorkManualRangesText,
  postAssessmentSaveCommand,
  postWorkApplyCommand,
  postWorkStatus,
  validateStrictSortedDisjointRanges,
} from './work-approval-contract';

const SALE = '86006';
const LINE_UUID = '11111111-1111-4111-8111-111111111111';
const NOTICE_UUID = '22222222-2222-4222-8222-222222222222';
const REQ_UUID = '33333333-3333-4333-8333-333333333333';
const RECEIPT_UUID = '44444444-4444-4444-8444-444444444444';
const FP = 'a'.repeat(64);

describe('v17 work-approval-contract', () => {
  it('exige huella criptográfica en assessmentSave y rechaza versión numérica de workStatus', () => {
    const valid = buildAssessmentSaveCommand({ sale: SALE, expectedFingerprint: FP });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.command).toEqual({
        op: 'assessmentSave',
        sale: SALE,
        expected: FP,
        page: 1,
        size: 50,
      });
    }

    expect(buildAssessmentSaveCommand({ sale: SALE, expectedFingerprint: '0' }).ok).toBe(false);
    expect(buildAssessmentSaveCommand({ sale: SALE, expectedFingerprint: '' }).ok).toBe(false);
  });

  it('construye comandos APPROVE (con y sin restart), RELEASE sin human, y REVIEW cerrado', () => {
    const approveNoRestart = buildWorkApproveCommand({
      sale: SALE,
      expectedVersion: 0,
      fingerprint: FP,
      requireRestart: false,
      restartConfirmed: false,
      requestUuid: REQ_UUID,
    });
    expect(approveNoRestart.ok).toBe(true);
    if (approveNoRestart.ok) {
      expect(approveNoRestart.command).toEqual({
        op: 'workApply',
        sale: SALE,
        action: 'APPROVE',
        reason: 'CHECKED',
        human: true,
        expected: 0,
        fingerprint: FP,
        request: REQ_UUID,
      });
    }

    // Si existe liberación previa, bloquea APPROVE mientras restartConfirmed sea false
    const missingRestartConfirm = buildWorkApproveCommand({
      sale: '86016',
      expectedVersion: 6,
      fingerprint: FP,
      requireRestart: true,
      restartConfirmed: false,
      requestUuid: REQ_UUID,
    });
    expect(missingRestartConfirm.ok).toBe(false);

    const approveWithRestart = buildWorkApproveCommand({
      sale: '86016',
      expectedVersion: 6,
      fingerprint: FP,
      requireRestart: true,
      restartConfirmed: true,
      requestUuid: REQ_UUID,
    });
    expect(approveWithRestart.ok).toBe(true);
    if (approveWithRestart.ok) {
      expect('restart' in approveWithRestart.command && approveWithRestart.command.restart).toBe(true);
    }

    // RELEASE nunca incluye human ni restart
    const release = buildWorkReleaseCommand({
      sale: '86007',
      expectedVersion: 1,
      fingerprint: FP,
      requestUuid: REQ_UUID,
    });
    expect(release.ok).toBe(true);
    if (release.ok) {
      expect(release.command).toEqual({
        op: 'workApply',
        sale: '86007',
        action: 'RELEASE',
        reason: 'CHECKED',
        expected: 1,
        fingerprint: FP,
        request: REQ_UUID,
      });
      expect('human' in release.command).toBe(false);
    }

    const review = buildWorkReviewCommand({
      sale: '86019',
      notice: NOTICE_UUID,
      resolution: 'INCORPORATED',
      expectedVersion: 0,
      fingerprint: FP,
      requestUuid: REQ_UUID,
    });
    expect(review.ok).toBe(true);
  });

  it('valida REJECT, CORRECT y SUSPEND con motivos cerrados y 1–8 PieceFields', () => {
    const noFields = buildWorkProblemCommand({
      sale: SALE,
      action: 'CORRECT',
      reason: 'WRONG_TEXT',
      fields: [],
      expectedVersion: 1,
      fingerprint: FP,
      requestUuid: REQ_UUID,
    });
    expect(noFields.ok).toBe(false);

    const boundedCorrect = buildWorkProblemCommand({
      sale: SALE,
      action: 'CORRECT',
      reason: 'DATE',
      fields: ['date', 'name'],
      line: LINE_UUID,
      lineQuantity: 20,
      ranges: [
        [1, 3],
        [5, 5],
      ],
      count: 4,
      expectedVersion: 2,
      fingerprint: FP,
      requestUuid: REQ_UUID,
    });
    expect(boundedCorrect.ok).toBe(true);
    if (boundedCorrect.ok && 'fields' in boundedCorrect.command) {
      expect(boundedCorrect.command.fields).toEqual(['date', 'name']);
      expect(boundedCorrect.command.count).toBe(4);
    }

    const suspend = buildWorkProblemCommand({
      sale: '86011',
      action: 'SUSPEND',
      reason: 'DESIGN',
      expectedVersion: 5,
      fingerprint: FP,
      requestUuid: REQ_UUID,
    });
    expect(suspend.ok).toBe(true);
  });

  it('compacta ordinales PENDING en rangos disjuntos exactos y rechaza lotes incompatibles o > 4096 bytes', () => {
    const compacted = buildWorkPrepareRangesFromOrdinals([1, 2, 3, 4, 5, 9, 10], 20);
    expect(compacted).toEqual({
      ok: true,
      ranges: [
        [1, 5],
        [9, 10],
      ],
      count: 7,
    });
    if (compacted.ok) {
      expect(formatRangesListCompact(compacted.ranges)).toBe('1–5, 9–10');
      const cmd = buildWorkPrepareCommand({
        sale: '86008',
        line: LINE_UUID,
        lineQuantity: 20,
        ranges: compacted.ranges,
        count: 7,
        expectedVersion: 2,
        fingerprint: FP,
        requestUuid: REQ_UUID,
      });
      expect(cmd.ok).toBe(true);
    }

    // Rango traslapado o desordenado rechazado
    expect(parseWorkManualRangesText('1-5, 5-7', 20).ok).toBe(false);
    expect(parseWorkManualRangesText('9-10, 1-5', 20).ok).toBe(false);
    expect(parseWorkManualRangesText('1-25', 20).ok).toBe(false);
    expect(validateStrictSortedDisjointRanges([[1, 5], [9, 10]], 8, 20).ok).toBe(false);

    // > 200 intervalos rechazados sin dividir
    const tooMany = Array.from({ length: 201 }, (_, i) => i * 2 + 1);
    expect(buildWorkPrepareRangesFromOrdinals(tooMany, 500).ok).toBe(false);

    // Cuerpo > 4096 bytes rechazado sin fragmentar (200 rangos de 8 dígitos -> ~4240 bytes)
    const manyRanges = Array.from(
      { length: 200 },
      (_, i) => [10_000_000 + i * 2, 10_000_000 + i * 2] as [number, number],
    );
    const oversize = buildWorkPrepareCommand({
      sale: '86020',
      line: LINE_UUID,
      lineQuantity: 20_000_000,
      ranges: manyRanges,
      count: 200,
      expectedVersion: 2,
      fingerprint: FP,
      requestUuid: REQ_UUID,
    });
    expect(oversize.ok).toBe(false);
    if (!oversize.ok) {
      expect(oversize.message).toContain('413');
    }

    // Cuerpo > 4096 bytes en REJECT con 200 rangos acotados también rechazado sin truncar
    const longReject = buildWorkProblemCommand({
      action: 'REJECT',
      sale: '86020',
      reason: 'AMBIGUOUS',
      fields: ['phrase', 'name'],
      line: LINE_UUID,
      lineQuantity: 20_000_000,
      ranges: manyRanges,
      count: 200,
      expectedVersion: 2,
      fingerprint: FP,
      requestUuid: REQ_UUID,
    });
    expect(longReject.ok).toBe(false);
    if (!longReject.ok) {
      expect(longReject.message).toContain('413');
    }
  });

  it('valida decodificadores estrictos, replay e invariantes de seguridad sin aprobar automáticamente', async () => {
    const badSynthetic = decodeWorkStatusPayloadText(
      JSON.stringify({
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        synthetic: false,
        version: 0,
        fingerprint: FP,
        assessment: null,
        approval: 'PENDING_APPROVAL',
        decision: null,
        release: null,
        stage: 'UNRELEASED',
        summary: { sale: SALE },
        rows: [],
        approved: 0,
        released: 0,
        states: {},
        canWork: false,
        completed: false,
      }),
      SALE,
    );
    expect(badSynthetic.ok).toBe(false);
    if (!badSynthetic.ok) {
      expect(badSynthetic.error.securityBarrier).toBe(true);
    }

    const badActionReceipt = decodeWorkApplyPayloadText(
      JSON.stringify({
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        synthetic: true,
        id: RECEIPT_UUID,
        version: 1,
        action: 'RELEASE',
        replay: false,
      }),
      'APPROVE',
    );
    expect(badActionReceipt.ok).toBe(false);

    const replayReceipt = await postWorkApplyCommand(
      {
        op: 'workApply',
        sale: SALE,
        action: 'APPROVE',
        reason: 'CHECKED',
        human: true,
        expected: 0,
        fingerprint: FP,
        request: REQ_UUID,
      },
      async () =>
        new Response(
          JSON.stringify({
            source: 'contract',
            commercial: false,
            automationAllowed: false,
            synthetic: true,
            id: RECEIPT_UUID,
            version: 1,
            action: 'APPROVE',
            replay: true,
          }),
          { status: 200 },
        ),
    );
    expect(replayReceipt.ok).toBe(true);
    if (replayReceipt.ok) {
      expect(replayReceipt.data.replay).toBe(true);
      expect(replayReceipt.data.action).toBe('APPROVE');
    }

    const barrier401 = await postWorkStatus({ sale: SALE }, undefined, async () =>
      new Response(JSON.stringify({ status: 401 }), { status: 401 }),
    );
    expect(barrier401.ok).toBe(false);
    if (!barrier401.ok && 'error' in barrier401) {
      expect(barrier401.error.securityBarrier).toBe(true);
      expect(barrier401.error.needsLogin).toBe(true);
    }

    const saveConflict = await postAssessmentSaveCommand(
      { op: 'assessmentSave', sale: SALE, expected: FP, page: 1, size: 50 },
      async () => new Response(JSON.stringify({ status: 409 }), { status: 409 }),
    );
    expect(saveConflict.ok).toBe(false);
    if (!saveConflict.ok && 'error' in saveConflict) {
      expect(saveConflict.error.isConflict).toBe(true);
    }
  });

  it('distingue SUFFICIENT vs evaluación persistida y exige reinicio tras liberación suspendida', () => {
    const baseSummary = {
      unresolvedLines: 0,
      sale: SALE,
      revision: 'rev-1',
      status: 'paid',
      acquired: '20',
      eligible: 20,
      assigned: 20,
      unassigned: 0,
      complete: 20,
      incomplete: 0,
      conflicts: 0,
      review: 0,
      files: 0,
      coverage: 100,
      sufficiency: 100,
      reasons: [],
      state: 'SUFFICIENT' as const,
    };

    const previewOnly = evaluateApprovalWorkflowEligibility({
      preview: {
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        approved: false,
        production: false,
        status: 'SUFFICIENT',
        fingerprint: FP,
        saved: null,
        page: 1,
        size: 50,
        total: 1,
        rows: [],
        summary: baseSummary,
      },
      current: {
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        approved: false,
        production: false,
        status: 'UNASSESSED',
        fingerprint: FP,
        saved: null,
        page: 1,
        size: 50,
        total: 1,
        rows: [],
        summary: baseSummary,
      },
      workStatus: {
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        synthetic: true,
        version: 0,
        fingerprint: FP,
        assessment: null,
        approval: 'PENDING_APPROVAL',
        decision: null,
        release: null,
        stage: 'UNRELEASED',
        page: 1,
        size: 50,
        total: 0,
        rows: [],
        summary: baseSummary,
        approved: 0,
        released: 0,
        states: {
          PENDING: 0,
          PREPARED: 0,
          IN_PROGRESS: 0,
          ENGRAVED: 0,
          QUALITY_APPROVED: 0,
          INCIDENT: 0,
          CANCELLED: 0,
          SUSPENDED: 0,
        },
        attempts: 0,
        additionalAttempts: 0,
        incidents: 0,
        completed: false,
        canWork: false,
      },
      workMessages: null,
      workReleases: null,
    });
    expect(previewOnly.canSaveAssessment).toBe(true);
    expect(previewOnly.canApprove).toBe(false);

    // Con evaluación persistida coincidente y liberación suspendida previa, habilita APPROVE exigiendo restart
    const suspendedWithSaved = evaluateApprovalWorkflowEligibility({
      preview: {
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        approved: false,
        production: false,
        status: 'SUFFICIENT',
        fingerprint: FP,
        saved: { id: 'a', created: '2026-12-15T00:00:00.000Z' },
        page: 1,
        size: 50,
        total: 1,
        rows: [],
        summary: baseSummary,
      },
      current: {
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        approved: false,
        production: false,
        status: 'SUFFICIENT',
        fingerprint: FP,
        saved: { id: 'a', created: '2026-12-15T00:00:00.000Z' },
        page: 1,
        size: 50,
        total: 1,
        rows: [],
        summary: baseSummary,
      },
      workStatus: {
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        synthetic: true,
        version: 7,
        fingerprint: FP,
        assessment: 'a',
        approval: 'APPROVED',
        decision: 'd1',
        release: 'r1',
        stage: 'SUSPENDED',
        page: 1,
        size: 50,
        total: 1,
        rows: [],
        summary: baseSummary,
        approved: 20,
        released: 0,
        states: {
          PENDING: 0,
          PREPARED: 0,
          IN_PROGRESS: 0,
          ENGRAVED: 0,
          QUALITY_APPROVED: 0,
          INCIDENT: 0,
          CANCELLED: 0,
          SUSPENDED: 20,
        },
        attempts: 20,
        additionalAttempts: 0,
        incidents: 0,
        completed: false,
        canWork: false,
      },
      workMessages: null,
      workReleases: {
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        synthetic: true,
        version: 7,
        fingerprint: FP,
        assessment: 'a',
        approval: 'APPROVED',
        decision: 'd1',
        release: 'r1',
        stage: 'SUSPENDED',
        page: 1,
        size: 20,
        total: 1,
        rows: [
          {
            id: 'r1',
            version: 3,
            created: '2026-12-15T00:00:00.000Z',
            approval: 'd1',
            assessment: 'a',
            revision: 'rev-1',
            latest: true,
            current: false,
            lines: [],
            stops: ['DESIGN'],
            reasons: ['SUSPENDED'],
          },
        ],
      },
      workHistory: {
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        synthetic: true,
        version: 7,
        fingerprint: FP,
        assessment: 'a',
        approval: 'APPROVED',
        decision: 'd1',
        release: 'r1',
        stage: 'SUSPENDED',
        page: 1,
        size: 20,
        total: 1,
        rows: [
          {
            id: 'd1',
            actor: 'u1',
            action: 'APPROVE',
            reason: 'CHECKED',
            version: 2,
            created: '2026-12-15T00:00:00.000Z',
            details: { revision: 'rev-1' },
            assessment: 'a',
            fingerprint: FP,
          },
        ],
      },
    });
    expect(suspendedWithSaved.requiresRestart).toBe(true);
    expect(suspendedWithSaved.canApprove).toBe(true);
    expect(suspendedWithSaved.canRelease).toBe(false);
  });
});
