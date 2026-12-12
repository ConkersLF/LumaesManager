import { describe, expect, it } from 'vitest';
import type { LabOrderDetail, LabScenarioRun } from './contracts';
import { LAB_SCENARIO_CATALOG } from './demo-data';
import {
  deriveRunOutcome,
  deriveRunSummaryFacts,
  filterCatalogByCategory,
  getCatalogCategories,
  getNextLabTabKey,
  getPreservedTimelineSteps,
  prependLabRun,
  removeLabRunById,
  resolveScenarioSelection,
} from './lab-workbench';

const SAMPLE_RUN: LabScenarioRun = {
  orderId: 'run-001',
  runId: 'run-001',
  scenarioId: 'guias-mixtas',
  scenarioName: 'Lapiceros y USB con guías distintas',
  category: 'personalización',
  createdAt: '2026-12-11T19:00:00.000Z',
  source: 'api',
  timeline: [
    {
      id: 'run-001-0',
      at: '2026-11-28T12:05:00.000Z',
      stage: 'receipt',
      title: 'Evento recibido',
      detail: 'rec-1',
      status: 'ok',
    },
    {
      id: 'run-001-1',
      at: '2026-11-28T12:01:00.000Z',
      stage: 'receipt',
      title: 'Evento recibido',
      detail: 'rec-1',
      status: 'ok',
    },
    {
      id: 'run-001-2',
      at: '2026-12-11T19:00:00.000Z',
      stage: 'message',
      title: 'Mensaje del vendedor',
      detail: 'Indica los textos de prueba',
      status: 'ok',
    },
  ],
};

const SAMPLE_DETAIL: LabOrderDetail = {
  id: 'run-001',
  externalRef: 'sim-order · run-001',
  packRef: null,
  account: { channel: 'fixture', sellerRef: 'DEMO' },
  soldAt: null,
  total: '79.80',
  currency: 'MXN',
  commercialStatus: 'paid',
  paymentStatus: 'confirmed',
  instructionStatus: 'awaiting_reply',
  productionStatus: 'pending_release',
  contactStatus: 'accepted',
  contactNote: 'Solicitud automática enviada',
  hasUncertainSend: false,
  shipping: {
    status: null,
    deadlineAt: null,
    deadlineStatus: 'unknown',
    deadlineSource: null,
  },
  units: { total: 2, personalized: 2, standard: 0, pendingAssignment: 2 },
  linePreviews: [],
  linePreviewsTruncated: false,
  totalLineCount: 0,
  generatedAt: '2026-12-11T19:00:00.000Z',
  isSimulated: true,
  buyer: null,
  relatedPackOrders: [],
  lines: [],
  linesTruncated: false,
  conversation: {
    id: 'run-001-thread',
    externalThreadRef: 'sim-thread',
    eligibility: {
      status: 'allowed',
      reasonLabel: 'Contacto permitido',
      reasonCode: 'allowed',
      checkedAt: '2026-12-11T19:00:00.000Z',
    },
    uncertainSend: null,
    messages: [
      {
        id: 'm1',
        externalMessageRef: null,
        sender: 'seller',
        bodyText: 'Línea 1\nLínea 2',
        sentAt: '2026-12-11T19:00:00.000Z',
        deliveryResult: 'accepted',
        attachments: [
          {
            id: 'sim-listing-1-v1',
            filename: 'sim-listing-1-v1.png',
            mimeType: 'image/png',
            guidePath: '/api/v1/lab/guides/sim-listing-1-v1',
          },
        ],
      },
    ],
    messagesTruncated: false,
    totalMessageCount: 1,
  },
};

describe('lab-workbench helpers', () => {
  it('conserva el catálogo completo real y mantiene o ajusta selección válida al cambiar categoría', () => {
    const categories = getCatalogCategories(LAB_SCENARIO_CATALOG);
    expect(categories[0]).toBe('todas');
    expect(categories.length).toBeGreaterThan(4);

    expect(
      resolveScenarioSelection(LAB_SCENARIO_CATALOG, 'personalización', 'guias-mixtas'),
    ).toBe('guias-mixtas');

    const ventaScenarios = filterCatalogByCategory(LAB_SCENARIO_CATALOG, 'venta');
    expect(
      resolveScenarioSelection(LAB_SCENARIO_CATALOG, 'venta', 'guias-mixtas'),
    ).toBe(ventaScenarios[0].id);

    expect(resolveScenarioSelection([], 'todas', 'guias-mixtas')).toBe('');
  });

  it('conserva secuencia original, eventos duplicados y marcas temporales sin reordenar', () => {
    const steps = getPreservedTimelineSteps(SAMPLE_RUN);
    expect(steps.map((s) => s.id)).toEqual(['run-001-0', 'run-001-1', 'run-001-2']);
    expect(steps[0].at).toBe('2026-11-28T12:05:00.000Z');
    expect(steps[1].at).toBe('2026-11-28T12:01:00.000Z');
  });

  it('administra corridas independientes, pestañas por teclado y resúmenes reales', () => {
    const secondRun: LabScenarioRun = {
      ...SAMPLE_RUN,
      runId: 'run-002',
      orderId: undefined,
      scenarioId: 'fault-429',
      scenarioName: '429',
      timeline: [
        {
          id: 'run-002-0',
          at: '2026-12-11T19:01:00.000Z',
          stage: 'error',
          title: 'Fallo simulado',
          detail: '429',
          status: 'error',
        },
      ],
    };

    const runs = prependLabRun([SAMPLE_RUN], secondRun);
    expect(runs.map((r) => r.runId)).toEqual(['run-002', 'run-001']);

    const afterRemove = removeLabRunById(runs, 'run-002', 'run-002');
    expect(afterRemove.runs.map((r) => r.runId)).toEqual(['run-001']);
    expect(afterRemove.nextActiveRunId).toBe('run-001');

    expect(getNextLabTabKey('summary', 'ArrowRight')).toBe('timeline');
    expect(getNextLabTabKey('timeline', 'ArrowRight')).toBe('messages');
    expect(getNextLabTabKey('summary', 'ArrowLeft')).toBe('messages');
    expect(getNextLabTabKey('messages', 'Home')).toBe('summary');
    expect(getNextLabTabKey('summary', 'End')).toBe('messages');

    expect(deriveRunOutcome(SAMPLE_RUN, SAMPLE_DETAIL).label).toBe('Mensaje simulado');
    expect(deriveRunOutcome(secondRun, null).label).toBe('Fallo simulado');

    const factsOk = deriveRunSummaryFacts(SAMPLE_RUN, SAMPLE_DETAIL, false);
    expect(factsOk.orderStatusLabel).toBe('Pagado');
    expect(factsOk.guideCount).toBe(1);
    expect(factsOk.messageCount).toBe(1);

    const factsError = deriveRunSummaryFacts(secondRun, null, false);
    expect(factsError.orderStatusLabel).toBe('No generado');
    expect(factsError.contactLabel).toBe('No evaluado');
  });
});
