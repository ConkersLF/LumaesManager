import { describe, expect, it } from 'vitest';
import type { OrderQueueFilter } from './contracts';
import {
  buildLocalPreviewRun,
  computeDemoDashboardSummary,
  DEMO_ORDERS,
  getDemoOrderDetail,
  matchesQueueFilter,
  queryDemoOrders,
} from './demo-data';
import { isLabAuthorizedEnv } from './lab-client';

describe('Proyección de demostración F4', () => {
  it('reproduce exactamente el escenario B con pago confirmado, fecha de compra pendiente y sin fecha de despacho', () => {
    const orderB = getDemoOrderDetail('demo-order-b');
    expect(orderB).not.toBeNull();
    expect(orderB?.externalRef).toBe('sim-order');
    expect(orderB?.commercialStatus).toBe('paid');
    expect(orderB?.paymentStatus).toBe('confirmed');
    expect(orderB?.instructionStatus).toBe('needs_review');
    expect(orderB?.productionStatus).toBe('pending_release');
    expect(orderB?.soldAt).toBeNull();
    expect(orderB?.shipping.deadlineAt).toBeNull();
    expect(orderB?.shipping.deadlineStatus).toBe('unknown');
    expect(orderB?.total).toBe('79.80');
    expect(orderB?.lines).toHaveLength(1);
    expect(orderB?.lines[0]).toMatchObject({
      sku: 'SIM-1',
      variation: 'natural',
      quantity: 2,
      unitPrice: '39.90',
      pendingAssignmentUnits: 2,
    });
    expect(orderB?.conversation?.messages).toHaveLength(2);
    expect(orderB?.conversation?.messages[0]?.deliveryResult).toBe('accepted');
    expect(orderB?.conversation?.messages[1]?.bodyText).toBe(
      'Alba y Bruno, uno por lapicero, fuente Sol.',
    );
  });

  it('mantiene coherencia 1:1 entre los conteos del resumen y cada cola filtrada', () => {
    const summary = computeDemoDashboardSummary();
    const pairs: Array<[OrderQueueFilter, keyof typeof summary.counts]> = [
      ['all', 'all'],
      ['today', 'today'],
      ['awaiting_reply', 'awaitingReply'],
      ['needs_review', 'needsReview'],
      ['incomplete', 'incomplete'],
      ['near_deadline', 'nearDeadline'],
      ['overdue', 'overdue'],
      ['exceptions', 'exceptions'],
    ];

    for (const [queue, key] of pairs) {
      const page = queryDemoOrders({ queue, limit: 50 });
      expect(page.items).toHaveLength(summary.counts[key]);
      expect(
        DEMO_ORDERS.filter((order) => matchesQueueFilter(order, queue)),
      ).toHaveLength(summary.counts[key]);
    }
  });

  it('separa pedidos vencidos de próximos a vencer y mantiene cancelación fuera del estado de pago', () => {
    const near = getDemoOrderDetail('demo-order-ship-near');
    const overdue = getDemoOrderDetail('demo-order-ship-overdue');
    const cancelled = getDemoOrderDetail('demo-order-cancelled');

    expect(near?.shipping.deadlineStatus).toBe('near_deadline');
    expect(overdue?.shipping.deadlineStatus).toBe('overdue');
    expect(cancelled?.commercialStatus).toBe('cancelled');
    expect(cancelled?.paymentStatus).toBe('unknown');
  });

  it('pagina por cursor opaco sin duplicar ni omitir filas', () => {
    const collectedIds: string[] = [];
    let cursor: string | undefined;

    for (let guard = 0; guard < 10; guard++) {
      const page = queryDemoOrders({ limit: 2, cursor });
      collectedIds.push(...page.items.map((item) => item.id));
      if (!page.nextCursor) break;
      cursor = page.nextCursor;
    }

    expect(collectedIds).toHaveLength(DEMO_ORDERS.length);
    expect(new Set(collectedIds).size).toBe(DEMO_ORDERS.length);
  });

  it('filtra por SKU y referencia y genera corridas independientes de laboratorio', () => {
    const onlyCoasters = queryDemoOrders({ q: 'SIM-4' });
    expect(onlyCoasters.items.map((i) => i.id)).toEqual(['demo-order-f']);

    const run1 = buildLocalPreviewRun('B', 1);
    const run2 = buildLocalPreviewRun('B', 2);
    expect(run1?.runId).not.toBe(run2?.runId);
    expect(run1?.timeline.some((s) => s.detail.includes('Alba y Bruno'))).toBe(true);
  });

  it('restringe el acceso de laboratorio exclusivamente a development y testing', () => {
    const lab = { ML_MODE: 'disabled', SIM_BASE_URL: 'http://wiremock:8080', SIM_KEY: 'fixture' };
    expect(isLabAuthorizedEnv({ APP_ENV: 'development' })).toBe(false);
    expect(isLabAuthorizedEnv({ ...lab, APP_ENV: 'development', RESOURCE_ENV: 'development' })).toBe(true);
    expect(isLabAuthorizedEnv({ APP_ENV: 'testing' })).toBe(false);
    expect(isLabAuthorizedEnv({ ...lab, APP_ENV: 'testing', RESOURCE_ENV: 'testing' })).toBe(true);
    expect(isLabAuthorizedEnv({ APP_ENV: 'production' })).toBe(false);
    expect(isLabAuthorizedEnv({})).toBe(false);
  });
});
