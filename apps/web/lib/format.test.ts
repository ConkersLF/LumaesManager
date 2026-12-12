import { describe, expect, it } from 'vitest';
import {
  buildGuideProxyPath,
  buildOrderActionHistory,
  compareOrdersPriority,
  computeUrgentOrdersCount,
  deliveryResultLabel,
  formatCompactDeadline,
  formatMXN,
  formatMexicoDateTime,
  getCommercialStatusMeta,
  getContactStatusMeta,
  getDeadlineBadgeMeta,
  resolveImageElementStatus,
} from './format';
import { DEMO_REFERENCE_CLOCK, getDemoOrderDetail } from './demo-data';

describe('Utilidades de formato es-MX y MXN', () => {
  it('formatea importes en pesos mexicanos', () => {
    expect(formatMXN('39.90')).toBe('$39.90 MXN');
    expect(formatMXN('79.80')).toBe('$79.80 MXN');
  });

  it('presenta fecha ausente con el texto explícito y convierte UTC a America/Mexico_City', () => {
    expect(formatMexicoDateTime(null, 'Fecha de compra por confirmar')).toBe(
      'Fecha de compra por confirmar',
    );
    const formatted = formatMexicoDateTime('2026-11-28T12:00:00.000Z', '—');
    expect(formatted).toContain('06:00');
  });

  it('distingue plazo desconocido, próximo y vencido, y traduce resultado del simulador', () => {
    expect(getDeadlineBadgeMeta('unknown', null).label).toBe('Sin fecha de despacho');
    expect(getDeadlineBadgeMeta('near_deadline', '2026-11-28T13:00:00.000Z').label).toBe(
      'Próximo a vencer',
    );
    expect(getDeadlineBadgeMeta('overdue', '2026-11-28T11:00:00.000Z').label).toBe(
      'Vencido',
    );
    expect(deliveryResultLabel('accepted')).toBe('Aceptado por el simulador');
    expect(getCommercialStatusMeta('cancelled').label).toBe('Cancelado');
  });

  it('resuelve estados de contacto del backend y tolera pedidos históricos sin campos', () => {
    expect(getContactStatusMeta(undefined, undefined)).toBeNull();
    expect(getContactStatusMeta('accepted', 'Solicitud automática enviada')).toMatchObject({
      tone: 'success',
      label: 'Solicitud automática enviada',
    });
    expect(getContactStatusMeta('guide_missing')?.tone).toBe('danger');
    expect(getContactStatusMeta('rejected')?.tone).toBe('danger');
    expect(getContactStatusMeta('uncertain')?.tone).toBe('warning');
    expect(getContactStatusMeta('standard')?.tone).toBe('neutral');
  });

  it('construye ruta proxy segura únicamente para adjuntos con guidePath válido', () => {
    expect(
      buildGuideProxyPath({
        id: 'sim-listing-1-v1',
        guidePath: '/api/v1/lab/guides/sim-listing-1-v1',
      }),
    ).toBe('/api/lab/guides/sim-listing-1-v1');
    expect(buildGuideProxyPath({ id: 'sim-file' })).toBeNull();
    expect(
      buildGuideProxyPath({
        id: '../etc/passwd',
        guidePath: '/api/v1/lab/guides/evil',
      }),
    ).toBeNull();
    expect(
      buildGuideProxyPath({
        id: 'sim-listing-1-v1',
        guidePath: 'https://external.example/evil.png',
      }),
    ).toBeNull();
  });

  it('detecta imágenes fallidas o cargadas antes de la hidratación de React', () => {
    expect(resolveImageElementStatus(null)).toBe('loading');
    expect(resolveImageElementStatus({ complete: false, naturalWidth: 0 })).toBe(
      'loading',
    );
    expect(resolveImageElementStatus({ complete: true, naturalWidth: 0 })).toBe(
      'error',
    );
    expect(resolveImageElementStatus({ complete: true, naturalWidth: 320 })).toBe(
      'loaded',
    );
  });

  it('calcula urgentes y etiqueta plazos compactos con referencia temporal en Mexico_City', () => {
    expect(
      computeUrgentOrdersCount({
        all: 38,
        today: 2,
        awaitingReply: 2,
        needsReview: 30,
        incomplete: 2,
        nearDeadline: 2,
        overdue: 1,
        exceptions: 7,
      }),
    ).toBe(3);

    expect(
      computeUrgentOrdersCount(
        {
          all: 3,
          today: 0,
          awaitingReply: 0,
          needsReview: 0,
          incomplete: 0,
          nearDeadline: 2,
          overdue: 1,
          exceptions: 1,
        },
        [
          {
            id: 'dup-1',
            shipping: {
              status: 'overdue',
              deadlineAt: '2026-11-28T11:00:00.000Z',
              deadlineStatus: 'overdue',
              deadlineSource: null,
            },
          },
          {
            id: 'dup-1',
            shipping: {
              status: 'near',
              deadlineAt: '2026-11-28T13:00:00.000Z',
              deadlineStatus: 'near_deadline',
              deadlineSource: null,
            },
          },
          {
            id: 'on-time-1',
            shipping: {
              status: 'ready',
              deadlineAt: '2026-11-29T18:00:00.000Z',
              deadlineStatus: 'on_time',
              deadlineSource: null,
            },
          },
        ],
      ),
    ).toBe(1);

    expect(
      formatCompactDeadline('overdue', '2026-11-28T11:00:00.000Z', DEMO_REFERENCE_CLOCK),
    ).toMatchObject({ label: 'Vencido', tone: 'danger' });
    expect(
      formatCompactDeadline('on_time', '2026-11-29T18:00:00.000Z', DEMO_REFERENCE_CLOCK),
    ).toMatchObject({ label: 'Mañana', tone: 'neutral' });
    expect(formatCompactDeadline('unknown', null, DEMO_REFERENCE_CLOCK)).toMatchObject({
      label: 'Sin fecha',
      sublabel: null,
      tone: 'neutral',
    });
  });

  it('ordena pedidos por prioridad de despacho y construye historial real sin inventar datos', () => {
    const overdue = getDemoOrderDetail('demo-order-ship-overdue');
    const near = getDemoOrderDetail('demo-order-ship-near');
    const incomplete = getDemoOrderDetail('demo-order-g');
    expect(overdue).not.toBeNull();
    expect(near).not.toBeNull();
    expect(incomplete).not.toBeNull();

    const sorted = [incomplete!, near!, overdue!].sort(compareOrdersPriority);
    expect(sorted.map((item) => item.id)).toEqual([
      'demo-order-ship-overdue',
      'demo-order-ship-near',
      'demo-order-g',
    ]);

    const history = buildOrderActionHistory(near!);
    expect(history.some((e) => e.title.includes('Venta registrada'))).toBe(true);
    expect(history.some((e) => e.title.includes('Elegibilidad de contacto'))).toBe(true);
    expect(history.some((e) => e.detail.includes('Alba y Bruno'))).toBe(true);
    expect(history.some((e) => e.title.includes('Despacho: Próximo a vencer'))).toBe(
      true,
    );
  });
});
