import { describe, expect, it } from 'vitest';
import {
  buildPiecePreviewPayloadCheck,
  buildPieceRequirementsPayload,
  buildPieceSaveConfirmFromPreview,
  computeStructuralDraftAssignmentCount,
  createEmptyEditorDraft,
  doesPieceReadMatchSelection,
  editorDraftFromReadResult,
  formatAssessmentReasonLabel,
  getAllowedFieldsForRule,
  getFieldOriginLabel,
  inspectImportListLocal,
  postAssessmentPreview,
  postExplicitEvaluateOrder,
  postPiecePreviewCommand,
  postPieceRead,
  postPieceSaveCommand,
  postReplyContent,
  postReplyFiles,
  summarizePiecePlanComparison,
  validateAndBuildPiecePlanPayload,
} from './piece-editor-contract';

const SALE = '86020';
const LINE_UUID = '11111111-1111-4111-8111-111111111111';
const EVAL_UUID = '22222222-2222-4222-8222-222222222222';
const RULE_UUID = '33333333-3333-4333-8333-333333333333';
const NOTICE_UUID = '44444444-4444-4444-8444-444444444444';

describe('v16 piece-editor-contract', () => {
  it('determina exactamente los campos habilitados por regla de catálogo (design y additional)', () => {
    expect(getAllowedFieldsForRule({ design: 'name', additional: false })).toEqual(['name', 'notes']);
    expect(getAllowedFieldsForRule({ design: 'logo', additional: false })).toEqual([
      'logo',
      'file',
      'notes',
    ]);
    expect(getAllowedFieldsForRule({ design: 'text', additional: true })).toEqual([
      'name',
      'text',
      'phrase',
      'date',
      'logo',
      'design',
      'notes',
      'file',
    ]);
  });

  it('valida campos UTF-16 <=256, controles ASCII, motivo y rangos de grupos no superpuestos', () => {
    const allowed = getAllowedFieldsForRule({ design: 'text', additional: true });
    const baseDraft = createEmptyEditorDraft();
    baseDraft.common = { phrase: 'Gracias por acompañarnos' };
    baseDraft.groups = [
      { fromText: '1', toText: '8', fields: { phrase: 'Grupo A' } },
      { fromText: '9', toText: '15', fields: { design: 'Floral' } },
    ];
    baseDraft.units = [
      { pieceText: '12', fields: { name: 'María' } },
      { pieceText: '13', fields: { name: 'María' } }, // duplicado textual válido en distinta pieza
    ];
    baseDraft.notices = [NOTICE_UUID];
    baseDraft.reason = 'Registro combinado';

    const okRes = validateAndBuildPiecePlanPayload({
      draft: baseDraft,
      lineQuantity: 20,
      allowedFields: allowed,
    });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.data.plan.common?.phrase).toBe('Gracias por acompañarnos');
      expect(okRes.data.plan.groups?.length).toBe(2);
      expect(okRes.data.plan.units?.length).toBe(2);
      expect(computeStructuralDraftAssignmentCount(okRes.data.plan, 20)).toBe(20);
    }

    // Superposición de grupos rechazada
    const overlapping = {
      ...baseDraft,
      groups: [
        { fromText: '1', toText: '10', fields: { phrase: 'A' } },
        { fromText: '10', toText: '15', fields: { phrase: 'B' } },
      ],
    };
    expect(
      validateAndBuildPiecePlanPayload({
        draft: overlapping,
        lineQuantity: 20,
        allowedFields: allowed,
      }).ok,
    ).toBe(false);

    // Exceso UTF-16 > 256 rechazado
    const longField = {
      ...baseDraft,
      common: { phrase: 'Á'.repeat(257) },
    };
    expect(
      validateAndBuildPiecePlanPayload({
        draft: longField,
        lineQuantity: 20,
        allowedFields: allowed,
      }).ok,
    ).toBe(false);

    // Caracteres de control rechazados
    const withNewline = {
      ...baseDraft,
      common: { phrase: 'Hola\nmundo' },
    };
    expect(
      validateAndBuildPiecePlanPayload({
        draft: withNewline,
        lineQuantity: 20,
        allowedFields: allowed,
      }).ok,
    ).toBe(false);
  });

  it('conserva el borrador completo a partir de pieceRead sin perder common, groups ni notices', () => {
    const draft = editorDraftFromReadResult({
      source: 'contract',
      commercial: false,
      automationAllowed: false,
      requiresReview: true,
      outcome: 'OK',
      id: '55555555-5555-4555-8555-555555555555',
      scope: 's',
      sale: 'internal',
      line: LINE_UUID,
      revision: 'r1',
      item: 'MLM101',
      variation: '1',
      quantity: 20,
      evaluation: EVAL_UUID,
      rule: RULE_UUID,
      ruleVersion: 1,
      version: 2,
      previous: 1,
      assigned: 20,
      pending: 0,
      actor: 'a',
      created: '2026-12-14T00:00:00.000Z',
      stale: false,
      state: 'RECORDED',
      reason: 'Previo',
      notices: [NOTICE_UUID],
      plan: {
        common: { phrase: 'Serie base' },
        groups: [{ from: 11, to: 20, fields: { phrase: 'Grupo dos' } }],
        units: [{ piece: 2, fields: { name: 'Ana, López' } }],
      },
    });
    expect(draft.common.phrase).toBe('Serie base');
    expect(draft.groups[0]).toEqual({ fromText: '11', toText: '20', fields: { phrase: 'Grupo dos' } });
    expect(draft.units[0]).toEqual({ pieceText: '2', fields: { name: 'Ana, López' } });
    expect(draft.notices).toEqual([NOTICE_UUID]);
  });

  it('inspecciona importación de listas preservando comas, acentos, numeración, colisiones y duplicados', () => {
    const allowed = ['name', 'notes'] as const;
    const okNumbered = inspectImportListLocal({
      rawList: '1. Á, B\r\n2. Á, B\r\n3. José María',
      column: 'name',
      lineQuantity: 20,
      allowedFields: allowed,
      existingUnits: [],
    });
    expect(okNumbered.ok).toBe(true);
    expect(okNumbered.rowCount).toBe(3);
    expect(okNumbered.numbered).toBe(true);
    expect(okNumbered.duplicates).toEqual([2]);
    expect(okNumbered.collidingUnits).toEqual([]);

    // Mezcla de formato rechazada
    const mixed = inspectImportListLocal({
      rawList: '1. Ana\nCarlos',
      column: 'name',
      lineQuantity: 20,
      allowedFields: allowed,
      existingUnits: [],
    });
    expect(mixed.ok).toBe(false);

    // Salto final con fila vacía rechazado
    const trailingEmpty = inspectImportListLocal({
      rawList: 'Ana\n',
      column: 'name',
      lineQuantity: 20,
      allowedFields: allowed,
      existingUnits: [],
    });
    expect(trailingEmpty.ok).toBe(false);

    // Colisión contra unidades individuales en 1..N detectada
    const collision = inspectImportListLocal({
      rawList: 'María\nJosé',
      column: 'name',
      lineQuantity: 20,
      allowedFields: allowed,
      existingUnits: [{ piece: 2 }],
    });
    expect(collision.ok).toBe(true);
    expect(collision.collidingUnits).toEqual([2]);
  });

  it('mide bytes UTF-8 para preview y save y bloquea 413 >4096 sin truncar (muestra 86020)', () => {
    const list20 = Array.from({ length: 20 }, (_, i) => `Árbol ${i}`).join('\n');
    const check20 = buildPiecePreviewPayloadCheck({
      sale: SALE,
      line: LINE_UUID,
      expected: 0,
      evaluation: EVAL_UUID,
      reason: 'Ensayo',
      plan: {},
      notices: [],
      list: list20,
      column: 'name',
    });
    expect(check20.ok).toBe(true);
    if (check20.ok) {
      expect(check20.previewBytes).toBeLessThanOrEqual(4096);
      const saveCheck = buildPieceSaveConfirmFromPreview(check20.command, 'a'.repeat(64));
      expect(saveCheck.ok).toBe(true);
      if (saveCheck.ok) {
        expect(saveCheck.bytes).toBeLessThanOrEqual(4096);
        expect(saveCheck.command.list).toBe(list20);
        expect(saveCheck.command.op).toBe('pieceSave');
      }
    }

    const list500 = Array.from({ length: 500 }, (_, i) => `Árbol ${i}`).join('\n');
    const check500 = buildPiecePreviewPayloadCheck({
      sale: SALE,
      line: LINE_UUID,
      expected: 0,
      evaluation: EVAL_UUID,
      reason: 'Ensayo',
      plan: {},
      notices: [],
      list: list500,
      column: 'name',
    });
    expect(check500.ok).toBe(false);
    if (!check500.ok) {
      expect(check500.statusCode).toBe(413);
      expect(check500.bytes).toBeGreaterThan(4096);
    }
  });

  it('valida requisitos compartidos (1..4 alternativas, <=12 exclusiones, solo campos habilitados)', () => {
    const built = buildPieceRequirementsPayload({
      sale: SALE,
      rule: RULE_UUID,
      expected: 1,
      alternatives: [['phrase', 'name']],
      exclusions: [['name', 'notes']],
      allowedFields: ['phrase', 'name', 'notes'],
    });
    expect(built.ok).toBe(true);

    const tooManyExcl = buildPieceRequirementsPayload({
      sale: SALE,
      rule: RULE_UUID,
      expected: 1,
      alternatives: [['phrase']],
      exclusions: Array.from({ length: 13 }, () => ['phrase', 'name'] as ['phrase', 'name']),
      allowedFields: ['phrase', 'name'],
    });
    expect(tooManyExcl.ok).toBe(false);
  });

  it('maneja outcome DAMAGED/UNAVAILABLE, errores 409/503/401/403 y contratos BFF de lectura y guardado', async () => {
    const damagedRead = await postPieceRead(
      { sale: SALE, line: LINE_UUID, piece: 1 },
      undefined,
      async () =>
        new Response(
          JSON.stringify({
            source: 'contract',
            commercial: false,
            automationAllowed: false,
            requiresReview: true,
            outcome: 'DAMAGED',
          }),
          { status: 200 },
        ),
    );
    expect(damagedRead.ok).toBe(true);
    if (damagedRead.ok) {
      expect(damagedRead.data.outcome).toBe('DAMAGED');
    }

    const unavailMsg = await postReplyContent(
      { sale: SALE, notice: NOTICE_UUID },
      undefined,
      async () =>
        new Response(
          JSON.stringify({
            source: 'contract',
            commercial: false,
            automationAllowed: false,
            requiresReview: true,
            outcome: 'UNAVAILABLE',
          }),
          { status: 200 },
        ),
    );
    expect(unavailMsg.ok).toBe(true);
    if (unavailMsg.ok) {
      expect(unavailMsg.data.outcome).toBe('UNAVAILABLE');
    }

    const tamperedFiles = await postReplyFiles(
      { sale: SALE, notice: NOTICE_UUID },
      undefined,
      async () =>
        new Response(
          JSON.stringify({
            source: 'contract',
            commercial: false,
            automationAllowed: false,
            requiresReview: true,
            outcome: 'OK',
            reply: NOTICE_UUID,
            observed: '2026-12-14T00:00:00.000Z',
            origin: 'created',
            files: [
              { id: `${NOTICE_UUID}/0`, name: 'a.png', size: '12', declared: 'image/png', verified: true, digest: null, state: 'UNVERIFIED' },
            ],
          }),
          { status: 200 },
        ),
    );
    expect(tamperedFiles.ok).toBe(false);

    const conflictSave = await postPieceSaveCommand(
      {
        op: 'pieceSave',
        sale: SALE,
        line: LINE_UUID,
        expected: 0,
        evaluation: EVAL_UUID,
        reason: 'Ensayo',
        plan: { common: { phrase: 'Hola' } },
      },
      async () => new Response(JSON.stringify({ status: 409 }), { status: 409 }),
    );
    expect(conflictSave.ok).toBe(false);
    if (!conflictSave.ok && 'error' in conflictSave) {
      expect(conflictSave.error.statusCode).toBe(409);
      expect(conflictSave.error.isConflict).toBe(true);
    }

    const preview403 = await postPiecePreviewCommand(
      {
        op: 'piecePreview',
        sale: SALE,
        line: LINE_UUID,
        expected: 0,
        evaluation: EVAL_UUID,
        reason: 'Ensayo',
        plan: {},
        list: 'Ana',
        column: 'name',
      },
      undefined,
      async () => new Response(JSON.stringify({ status: 403 }), { status: 403 }),
    );
    expect(preview403.ok).toBe(false);
    if (!preview403.ok && 'error' in preview403) {
      expect(preview403.error.securityBarrier).toBe(true);
    }

    const evalMismatch = await postExplicitEvaluateOrder(SALE, async () =>
      new Response(
        JSON.stringify({
          source: 'contract',
          commercial: false,
          automationAllowed: false,
          request: EVAL_UUID,
          evaluated: '2026-12-14T00:00:00.000Z',
          orderCount: 1,
          orders: [{ external: '99999', pack: null, status: 'paid', revision: 'r1' }],
          lines: [],
        }),
        { status: 200 },
      ),
    );
    expect(evalMismatch.ok).toBe(false);

    const assessSaleMismatch = await postAssessmentPreview(
      { sale: SALE },
      undefined,
      async () =>
        new Response(
          JSON.stringify({
            source: 'contract',
            commercial: false,
            automationAllowed: false,
            approved: false,
            production: false,
            status: 'UNASSIGNED',
            fingerprint: 'fp',
            saved: null,
            page: 1,
            size: 50,
            total: 0,
            rows: [],
            summary: { sale: '86001' },
          }),
          { status: 200 },
        ),
    );
    expect(assessSaleMismatch.ok).toBe(false);

    expect(getFieldOriginLabel('group')).toBe('Grupo');
    expect(formatAssessmentReasonLabel('MISSING_NAME')).toBe('Falta campo obligatorio: Nombre');
  });

  it('rechaza respuestas pieceRead de otro ordinal, línea, versión o venta (regresión UI v16)', () => {
    const piece1Read = {
      source: 'contract' as const,
      commercial: false as const,
      automationAllowed: false as const,
      requiresReview: true as const,
      outcome: 'OK' as const,
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      scope: 'scope-1',
      sale: '88513cc6-8fb7-493e-b1fa-a611c5a345f1',
      line: LINE_UUID,
      revision: 'rev-1',
      item: 'MLM102',
      variation: '2',
      quantity: 20,
      evaluation: EVAL_UUID,
      rule: RULE_UUID,
      ruleVersion: 1,
      version: 1,
      previous: null,
      assigned: 20,
      pending: 0,
      actor: 'actor-1',
      created: '2026-12-15T00:00:00.000Z',
      stale: false,
      state: 'RECORDED' as const,
      plan: {
        common: { phrase: 'Serie de ensayo' },
        units: [{ piece: 1, fields: { name: 'Árbol 0' } }],
      },
      reason: 'Ensayo',
      notices: [],
      effective: {
        piece: 1,
        fields: { phrase: 'Serie de ensayo', name: 'Árbol 0' },
        origin: { phrase: 'common', name: 'unit' },
        replaced: [],
      },
    };

    // Entrada de pieza 1 coincide con selección 1
    expect(
      doesPieceReadMatchSelection(
        { sale: '86003', line: LINE_UUID, version: null, ordinal: 1, data: piece1Read },
        { sale: '86003', line: LINE_UUID, version: null, ordinal: 1 },
      ),
    ).toBe(true);

    // Al cambiar a ordinal 16, 12, otra línea, versión o venta, se rechaza estrictamente
    expect(
      doesPieceReadMatchSelection(
        { sale: '86003', line: LINE_UUID, version: null, ordinal: 1, data: piece1Read },
        { sale: '86003', line: LINE_UUID, version: null, ordinal: 16 },
      ),
    ).toBe(false);
    expect(
      doesPieceReadMatchSelection(
        { sale: '86003', line: LINE_UUID, version: null, ordinal: 16, data: piece1Read },
        { sale: '86003', line: LINE_UUID, version: null, ordinal: 16 },
      ),
    ).toBe(false);
    expect(
      doesPieceReadMatchSelection(
        { sale: '86003', line: LINE_UUID, version: 1, ordinal: 1, data: piece1Read },
        { sale: '86003', line: LINE_UUID, version: null, ordinal: 1 },
      ),
    ).toBe(false);
    expect(
      doesPieceReadMatchSelection(
        { sale: '86003', line: LINE_UUID, version: null, ordinal: 1, data: piece1Read },
        { sale: '86017', line: LINE_UUID, version: null, ordinal: 1 },
      ),
    ).toBe(false);

    const comparison = summarizePiecePlanComparison(
      { common: { phrase: 'Serie concurrente v3' }, groups: [{ from: 1, to: 10, fields: { name: 'Ana' } }] },
      [NOTICE_UUID],
    );
    expect(comparison).toContain('Compartido: Frase: Serie concurrente v3');
    expect(comparison).toContain('Grupos (1): #1-10');
    expect(comparison).toContain('Avisos vinculados: 1');
  });
});
