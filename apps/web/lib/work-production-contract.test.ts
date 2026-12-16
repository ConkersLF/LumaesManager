import { needsFreshWorkStatus } from './work-approval-contract';
import { describe, expect, it } from 'vitest';
import {
  buildProductionBatchProblemCommand,
  buildProductionBatchProgressCommand,
  buildWorkFinishCommand,
  buildWorkSuspendCommand,
  classifyReleaseHistoryBadge,
  decodeReleaseUnitsPayloadText,
  evaluateProductionWorkspace,
  fetchAuthorizedLineInstructionsRevision,
  filterVisibleUnitsLocally,
  inspectSelectedOrdinalsForAction,
  parseReleaseIntervalInputs,
  postReleaseUnits,
} from './work-production-contract';
import type { PieceInfo, ReleaseInfo } from '@lumaes/contracts';
import type { WorkStatusResponse } from './work-approval-contract';

const SALE = '86015';
const LINE_UUID = '11111111-1111-4111-8111-111111111111';
const RELEASE_UUID = '22222222-2222-4222-8222-222222222222';
const OLD_RELEASE_UUID = '33333333-3333-4333-8333-333333333333';
const INSTR_REV2_UUID = '44444444-4444-4444-8444-444444444444';
const REQ_UUID = '55555555-5555-4555-8555-555555555555';
const FP = 'b'.repeat(64);

function makeSampleRelease(overrides: Partial<ReleaseInfo> = {}): ReleaseInfo {
  return {
    id: RELEASE_UUID,
    version: 2,
    created: '2026-12-15T01:00:00.000Z',
    approval: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    assessment: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    revision: 'rev-2',
    latest: true,
    current: true,
    lines: [
      {
        line: LINE_UUID,
        eligible: 20,
        instructions: INSTR_REV2_UUID,
        requirementVersion: 1,
        notices: [],
      },
    ],
    stops: [],
    reasons: [],
    ...overrides,
  };
}

function makeSampleWorkStatus(overrides: Partial<WorkStatusResponse> = {}): WorkStatusResponse {
  return {
    source: 'contract',
    commercial: false,
    automationAllowed: false,
    synthetic: true,
    version: 8,
    fingerprint: FP,
    assessment: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    approval: 'APPROVED',
    decision: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    release: RELEASE_UUID,
    stage: 'RELEASED',
    page: 1,
    size: 50,
    total: 1,
    rows: [
      {
        line: LINE_UUID,
        eligible: 20,
        instructions: INSTR_REV2_UUID,
        requirementVersion: 1,
        notices: [],
      },
    ],
    summary: {
      sale: SALE,
      revision: 'rev-2',
      status: 'paid',
      acquired: '2026-12-15T00:00:00.000Z',
      unresolvedLines: 0,
      eligible: 20,
      assigned: 20,
      unassigned: 0,
      complete: 20,
      incomplete: 0,
      conflicts: 0,
      review: 0,
      files: 0,
      coverage: 1,
      sufficiency: 1,
      state: 'SUFFICIENT',
      reasons: [],
    },
    approved: 20,
    released: 20,
    states: {
      PENDING: 0,
      PREPARED: 0,
      IN_PROGRESS: 0,
      ENGRAVED: 2,
      QUALITY_APPROVED: 18,
      INCIDENT: 0,
      CANCELLED: 0,
      SUSPENDED: 0,
    },
    attempts: 20,
    additionalAttempts: 0,
    incidents: 0,
    completed: false,
    canWork: true,
    ...overrides,
  };
}

function makePieceMeta(overrides: Partial<PieceInfo> = {}): PieceInfo {
  return {
    id: INSTR_REV2_UUID,
    scope: 'LINE',
    sale: 'uuid-sale',
    line: LINE_UUID,
    revision: 'rev-2',
    item: 'MLM101',
    variation: '9001',
    quantity: 20,
    evaluation: 'eval-1',
    rule: 'rule-1',
    ruleVersion: 1,
    version: 2,
    previous: 1,
    assigned: 20,
    pending: 0,
    actor: 'admin',
    created: '2026-12-15T01:00:00.000Z',
    stale: false,
    state: 'RECORDED',
    ...overrides,
  };
}

describe('v18 work-production-contract', () => {
  it('construye comandos estrictos de producción (START, ENGRAVE, VERIFY, REPLACE, FAIL, INCIDENT, FINISH, SUSPEND) y bloquea > 4096 B', () => {
    const start = buildProductionBatchProgressCommand({
      sale: '86014',
      action: 'START',
      line: LINE_UUID,
      lineQuantity: 20,
      ranges: [
        [1, 5],
        [9, 10],
      ],
      count: 7,
      expectedVersion: 3,
      fingerprint: FP,
      requestUuid: REQ_UUID,
    });
    expect(start.ok).toBe(true);
    if (start.ok) {
      expect(start.command).toEqual({
        op: 'workApply',
        sale: '86014',
        action: 'START',
        line: LINE_UUID,
        ranges: [
          [1, 5],
          [9, 10],
        ],
        count: 7,
        reason: 'CHECKED',
        expected: 3,
        fingerprint: FP,
        request: REQ_UUID,
      });
      expect('human' in start.command).toBe(false);
    }

    const fail = buildProductionBatchProblemCommand({
      sale: SALE,
      action: 'FAIL',
      reason: 'WRONG_TEXT',
      line: LINE_UUID,
      lineQuantity: 20,
      ranges: [[4, 5]],
      count: 2,
      expectedVersion: 8,
      fingerprint: FP,
      requestUuid: REQ_UUID,
    });
    expect(fail.ok).toBe(true);
    if (fail.ok) {
      expect('fields' in fail.command).toBe(false);
      expect('human' in fail.command).toBe(false);
      expect(fail.command.action).toBe('FAIL');
      expect(fail.command.reason).toBe('WRONG_TEXT');
    }

    const finish = buildWorkFinishCommand({
      sale: SALE,
      expectedVersion: 10,
      fingerprint: FP,
      requestUuid: REQ_UUID,
    });
    expect(finish.ok).toBe(true);
    if (finish.ok) {
      expect(finish.command).toEqual({
        op: 'workApply',
        sale: SALE,
        action: 'FINISH',
        reason: 'CHECKED',
        expected: 10,
        fingerprint: FP,
        request: REQ_UUID,
      });
      expect('line' in finish.command).toBe(false);
      expect('ranges' in finish.command).toBe(false);
      expect('human' in finish.command).toBe(false);
    }

    const suspend = buildWorkSuspendCommand({
      sale: SALE,
      reason: 'DESIGN',
      expectedVersion: 10,
      fingerprint: FP,
      requestUuid: REQ_UUID,
    });
    expect(suspend.ok).toBe(true);
    if (suspend.ok) {
      expect('line' in suspend.command).toBe(false);
      expect(suspend.command.action).toBe('SUSPEND');
    }

    const hugeRanges = Array.from(
      { length: 200 },
      (_, i) => [10_000_000 + i * 2, 10_000_000 + i * 2] as [number, number],
    );
    const over = buildProductionBatchProgressCommand({
      sale: '86020',
      action: 'ENGRAVE',
      line: LINE_UUID,
      lineQuantity: 20_000_000,
      ranges: hugeRanges,
      count: 200,
      expectedVersion: 2,
      fingerprint: FP,
      requestUuid: REQ_UUID,
    });
    expect(over.ok).toBe(false);
    if (!over.ok) {
      expect(over.message).toContain('413');
    }
  });

  it('impide FINISH cuando quedan unidades ENGRAVED sin verificar y separa liberación histórica en solo lectura', () => {
    const partialVerified = makeSampleWorkStatus({
      states: {
        PENDING: 0,
        PREPARED: 0,
        IN_PROGRESS: 0,
        ENGRAVED: 2,
        QUALITY_APPROVED: 18,
        INCIDENT: 0,
        CANCELLED: 0,
        SUSPENDED: 0,
      },
      incidents: 3,
    });
    const evalPartial = evaluateProductionWorkspace({
      workStatus: partialVerified,
      selectedRelease: makeSampleRelease(),
      writeLocked: false,
    });
    expect(evalPartial.canFinish).toBe(false);
    expect(evalPartial.pendingVerifyCount).toBe(2);
    expect(evalPartial.activeIncidentCount).toBe(0);
    expect(evalPartial.historicalIncidentCount).toBe(3);
    expect(evalPartial.finishBlockers.some((b) => b.includes('ENGRAVED'))).toBe(true);

    const readyAll = makeSampleWorkStatus({
      states: {
        PENDING: 0,
        PREPARED: 0,
        IN_PROGRESS: 0,
        ENGRAVED: 0,
        QUALITY_APPROVED: 20,
        INCIDENT: 0,
        CANCELLED: 0,
        SUSPENDED: 0,
      },
    });
    expect(
      evaluateProductionWorkspace({
        workStatus: readyAll,
        selectedRelease: makeSampleRelease(),
        writeLocked: false,
      }).canFinish,
    ).toBe(true);

    const supersededRelease = makeSampleRelease({
      id: OLD_RELEASE_UUID,
      version: 1,
      latest: false,
      current: false,
      reasons: ['SUPERSEDED'],
    });
    const historicalEval = evaluateProductionWorkspace({
      workStatus: readyAll,
      selectedRelease: supersededRelease,
      writeLocked: false,
    });
    expect(historicalEval.isHistoricalReleaseSelected).toBe(true);
    expect(historicalEval.canMutatePhysical).toBe(false);
    expect(historicalEval.canFinish).toBe(false);
    expect(historicalEval.canSuspend).toBe(false);

    // SUPERSEDED no se confunde con suspensión explícita
    const supersededBadge = classifyReleaseHistoryBadge(supersededRelease);
    expect(supersededBadge.isSuperseded).toBe(true);
    expect(supersededBadge.isExplicitlySuspended).toBe(false);

    // Una liberación vigente SUSPENDIDA (latest=true, current=false, reasons=['SUSPENDED']) no se trata como histórica
    const suspendedLatest = makeSampleRelease({
      id: RELEASE_UUID,
      version: 2,
      latest: true,
      current: false,
      reasons: ['SUSPENDED'],
      stops: ['DESIGN'],
    });
    const suspendedStatus = makeSampleWorkStatus({
      stage: 'SUSPENDED',
      canWork: false,
    });
    const suspendedEval = evaluateProductionWorkspace({
      workStatus: suspendedStatus,
      selectedRelease: suspendedLatest,
      writeLocked: false,
    });
    expect(suspendedEval.isHistoricalReleaseSelected).toBe(false);
    expect(suspendedEval.canMutatePhysical).toBe(false);
    expect(suspendedEval.stateTag.label).toBe('Suspendido');
    expect(classifyReleaseHistoryBadge(suspendedLatest).isExplicitlySuspended).toBe(true);
  });

  it('valida decodificación estricta de releaseUnits (readOnly=true, synthetic=true) y pareja {from,to}', async () => {
    const halfInterval = await postReleaseUnits({
      sale: '86016',
      release: OLD_RELEASE_UUID,
      line: LINE_UUID,
      from: 2,
    });
    expect(halfInterval.ok).toBe(false);
    if (!halfInterval.ok && 'error' in halfInterval) {
      expect(halfInterval.error.statusCode).toBe(400);
    }

    expect(parseReleaseIntervalInputs('2', '', 20).ok).toBe(false);
    expect(parseReleaseIntervalInputs('', '7', 20).ok).toBe(false);
    expect(parseReleaseIntervalInputs('', '', 20)).toEqual({ ok: true, interval: null });
    expect(parseReleaseIntervalInputs('2', '7', 20)).toEqual({
      ok: true,
      interval: { from: 2, to: 7 },
    });

    const badReadOnly = decodeReleaseUnitsPayloadText(
      JSON.stringify({
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        synthetic: true,
        readOnly: false,
        version: 4,
        fingerprint: FP,
        assessment: 'a',
        approval: 'APPROVED',
        decision: 'd1',
        release: OLD_RELEASE_UUID,
        stage: 'RELEASED',
        page: 1,
        size: 20,
        total: 6,
        from: 2,
        to: 7,
        physical: { PREPARED: 6 },
        selected: makeSampleRelease({ id: OLD_RELEASE_UUID, current: false, latest: false }),
        rows: [],
      }),
      OLD_RELEASE_UUID,
      LINE_UUID,
    );
    expect(badReadOnly.ok).toBe(false);

    const valid = decodeReleaseUnitsPayloadText(
      JSON.stringify({
        source: 'contract',
        commercial: false,
        automationAllowed: false,
        synthetic: true,
        readOnly: true,
        version: 4,
        fingerprint: FP,
        assessment: 'a',
        approval: 'APPROVED',
        decision: 'd1',
        release: OLD_RELEASE_UUID,
        stage: 'RELEASED',
        page: 1,
        size: 3,
        total: 6,
        from: 2,
        to: 7,
        physical: { QUALITY_APPROVED: 4, ENGRAVED: 2 },
        selected: makeSampleRelease({
          id: OLD_RELEASE_UUID,
          version: 1,
          current: false,
          latest: false,
          reasons: ['SUPERSEDED'],
        }),
        rows: [
          {
            piece: 2,
            state: 'QUALITY_APPROVED',
            effective: 'QUALITY_APPROVED',
            attempt: 1,
            incidents: 0,
            verified: true,
            last: 'VERIFY',
            lastAt: '2026-12-15T01:30:00.000Z',
          },
        ],
      }),
      OLD_RELEASE_UUID,
      LINE_UUID,
    );
    expect(valid.ok).toBe(true);
  });

  it('localiza la revisión histórica autorizada mediante lines[i].instructions en pieceHistory paginado y valida pieceRead exacto', async () => {
    const targetRevUuid = '66666666-6666-4666-8666-666666666666';
    const historyCalls: (number | undefined)[] = [];
    const result = await fetchAuthorizedLineInstructionsRevision({
      sale: '86016',
      releaseId: OLD_RELEASE_UUID,
      line: {
        line: LINE_UUID,
        eligible: 20,
        instructions: targetRevUuid,
        requirementVersion: 1,
        notices: [],
      },
      pieceOrdinal: 3,
      fetchHistoryImpl: async (p) => {
        historyCalls.push(p.before);
        if (p.before === undefined) {
          return {
            ok: true,
            data: {
              source: 'contract',
              commercial: false,
              automationAllowed: false,
              requiresReview: true,
              outcome: 'OK',
              rows: [
                makePieceMeta({
                  id: '99999999-9999-4999-8999-999999999999',
                  version: 5,
                  active: undefined,
                } as Partial<PieceInfo>),
              ],
            },
          };
        }
        return {
          ok: true,
          data: {
            source: 'contract',
            commercial: false,
            automationAllowed: false,
            requiresReview: true,
            outcome: 'OK',
            rows: [makePieceMeta({ id: targetRevUuid, version: 2 })],
          },
        };
      },
      fetchReadImpl: async (p) => {
        expect(p.version).toBe(2);
        expect(p.piece).toBe(3);
        return {
          ok: true,
          data: {
            source: 'contract',
            commercial: false,
            automationAllowed: false,
            requiresReview: true,
            outcome: 'OK',
            ...makePieceMeta({ id: targetRevUuid, version: 2 }),
            reason: 'rev-liberada',
            notices: [],
            plan: {
              common: { phrase: 'Equipo Norte' },
              groups: [{ from: 1, to: 10, fields: { text: 'Grupo A' } }],
              units: [],
            },
            effective: {
              piece: 3,
              fields: { phrase: 'Equipo Norte', text: 'Grupo A' },
              origin: { phrase: 'shared', text: 'group' },
              replaced: [],
            },
          },
        };
      },
    });
    expect(historyCalls).toEqual([undefined, 4]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.expectedVersion).toBe(2);
      expect(result.data.groups).toEqual([{ from: 1, to: 10, fields: { text: 'Grupo A' } }]);
    }
  });

  it('diagnostica selecciones mixtas y distingue filtros aplicados solo sobre la página visible', () => {
    const visible = [
      { piece: 1, state: 'PREPARED' as const, effective: 'PREPARED' as const, attempt: 1, incidents: 0 },
      { piece: 2, state: 'PENDING' as const, effective: 'PENDING' as const, attempt: 2, incidents: 1 },
      { piece: 3, state: 'ENGRAVED' as const, effective: 'ENGRAVED' as const, attempt: 1, incidents: 0 },
    ];
    const diag = inspectSelectedOrdinalsForAction({
      selectedOrdinals: [1, 2, 45],
      visibleUnits: visible,
      action: 'START',
    });
    expect(diag.compatibleVisible).toEqual([1]);
    expect(diag.incompatibleVisible).toEqual([
      { piece: 2, state: 'PENDING', effective: 'PENDING' },
    ]);
    expect(diag.outOfPageSelected).toBe(1);
    expect(diag.allVisibleMatched).toBe(false);

    expect(filterVisibleUnitsLocally(visible, 'INCIDENTS_OPEN_OR_HIST').map((r) => r.piece)).toEqual([
      2,
    ]);
    expect(filterVisibleUnitsLocally(visible, 'UNVERIFIED_ONLY').map((r) => r.piece)).toEqual([3]);
  });
});

it('oculta indicadores ante 409 y 503 hasta conseguir una lectura nueva',()=>{
 for(const outcome of ['conflict_409','uncertain_503'] as const){
  for(const serverRefreshState of ['idle','loading','error'] as const)
   expect(needsFreshWorkStatus({outcome,serverRefreshState})).toBe(true);
  expect(needsFreshWorkStatus({outcome,serverRefreshState:'fresh'})).toBe(false);
 }
});
it('la liberación actual terminada no permite registrar trabajo',()=>{
 const rel=makeSampleRelease({current:true,latest:true,reasons:[]});
 const status=makeSampleWorkStatus({release:rel.id,completed:true,canWork:false,stage:'COMPLETED'});
 expect(classifyReleaseHistoryBadge(rel,status).label).toBe('Trabajo finalizado');
 expect(classifyReleaseHistoryBadge(rel,null).tone).toBe('neutral');
});
