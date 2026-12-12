import { describe, expect, it } from 'vitest';
import { DEMO_ORDERS } from './demo-data';
import {
  buildOperationStatus,
  buildPriorityFooterText,
  formatUrgentBreakdown,
  selectPriorityUrgentOrders,
} from './dashboard';

describe('Helpers de Estado del sistema (/)', () => {
  it('distingue conectividad de backend, simulación e integración ML sin inventar estado real', () => {
    const connectedSim = buildOperationStatus({
      ready: { status: 'ready', environment: 'development', version: '0.1.0' },
      fallbackAppEnv: 'development',
      mlMode: 'disabled',
      labEnabled: true,
    });
    expect(connectedSim.backendLabel).toBe('Conectado');
    expect(connectedSim.availabilityText).toBe('Sistema disponible');
    expect(connectedSim.mlLabel).toBe('No conectado · simulación');
    expect(connectedSim.safetyNotice).toBe(
      'Sin envíos de mensajes ni cambios en producción.',
    );

    const unknownMl = buildOperationStatus({
      ready: undefined,
      fallbackAppEnv: 'production',
      mlMode: undefined,
      labEnabled: false,
    });
    expect(unknownMl.backendLabel).toBe('No disponible');
    expect(unknownMl.availabilityText).toBe('Disponibilidad limitada');
    expect(unknownMl.mlLabel).toBe('No verificado');
    expect(unknownMl.safetyNotice).toBeNull();
  });

  it('selecciona máximo 5 urgentes únicos con vencidos primero y excluye pedidos en tiempo', () => {
    const overdue = DEMO_ORDERS.find((o) => o.id === 'demo-order-ship-overdue')!;
    const near = DEMO_ORDERS.find((o) => o.id === 'demo-order-ship-near')!;
    const onTime = DEMO_ORDERS.find((o) => o.id === 'demo-order-f')!;

    const extraUrgent = Array.from({ length: 5 }, (_, i) => ({
      ...near,
      id: `extra-near-${i}`,
    }));

    const selected = selectPriorityUrgentOrders([
      onTime,
      near,
      overdue,
      overdue, // duplicado intencional
      ...extraUrgent,
    ]);

    expect(selected).toHaveLength(5);
    expect(selected[0]?.id).toBe('demo-order-ship-overdue');
    expect(new Set(selected.map((o) => o.id)).size).toBe(5);
    expect(selected.some((o) => o.id === 'demo-order-f')).toBe(false);
  });

  it('formatea desglose verificado y pie de lista prioritaria sin fabricar ceros ante fallos', () => {
    expect(
      formatUrgentBreakdown({
        all: 38,
        today: 2,
        awaitingReply: 2,
        needsReview: 30,
        incomplete: 2,
        nearDeadline: 2,
        overdue: 1,
        exceptions: 7,
      }),
    ).toBe('1 vencido · 2 próximos');

    expect(formatUrgentBreakdown(null)).toBe('Sin datos disponibles');

    expect(
      buildPriorityFooterText({
        visibleCount: 3,
        urgentOk: true,
        summaryCounts: {
          all: 38,
          today: 2,
          awaitingReply: 2,
          needsReview: 30,
          incomplete: 2,
          nearDeadline: 2,
          overdue: 1,
          exceptions: 7,
        },
      }),
    ).toBe('3 pedidos urgentes · Vista resumida');

    expect(
      buildPriorityFooterText({
        visibleCount: 5,
        urgentOk: true,
        summaryCounts: {
          all: 45,
          today: 2,
          awaitingReply: 2,
          needsReview: 30,
          incomplete: 2,
          nearDeadline: 5,
          overdue: 2,
          exceptions: 7,
        },
      }),
    ).toBe('Mostrando 5 de 7 urgentes');

    expect(
      buildPriorityFooterText({
        visibleCount: 5,
        urgentOk: true,
        hasMoreUrgent: true,
        summaryCounts: null,
      }),
    ).toBe('Mostrando 5 pedidos urgentes · Vista resumida');

    expect(
      buildPriorityFooterText({
        visibleCount: 0,
        urgentOk: false,
        summaryCounts: null,
      }),
    ).toBe('Datos no disponibles');
  });
});
