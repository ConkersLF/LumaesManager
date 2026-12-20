import { describe, expect, it, vi } from 'vitest';
import type { IntegrationSnapshot } from '@lumaes/contracts';
import {
  decodeIntegrationSnapshotPayloadText,
  deriveObligationGroupSummary,
  fetchAdminIntegrationSnapshot,
  formatOldestObligationDuration,
  getSnapshotAlertPresentation,
  getSnapshotCapabilityLabel,
  getSnapshotConnectionPresentation,
  getSnapshotCursorModeLabel,
  getSnapshotServicePresentation,
  parseSafeIntegrationTab,
} from './integration-monitor';

const SAMPLE_INTEGRATION: IntegrationSnapshot = {
  commercial: false,
  environment: 'testing',
  source: 'contract',
  automationAllowed: false,
  mode: 'snapshot',
  receiver: 'disabled',
  stopped: false,
  capabilities: ['orders', 'shipments'],
  connection: {
    status: 'CONNECTED',
    expiresAt: '2026-12-20T14:35:49.599Z',
    reviewAt: '2026-12-20T14:33:49.599Z',
    renewedAt: null,
  },
  services: [
    { name: 'renew', state: 'unknown' },
    { name: 'consume', state: 'unknown' },
    { name: 'dispatch', state: 'unknown' },
    { name: 'sync', state: 'unknown' },
    { name: 'reconcile', state: 'unknown' },
    { name: 'missed', state: 'unknown' },
  ],
  alerts: ['gap'],
  summary: {
    groups: [{ status: 'DONE', error: null, _count: 55 }],
    incomplete: 1,
    review: 36,
    orders: 54,
    logisticsReview: 0,
    duplicates: 0,
    oldestMs: null,
    cursors: [
      {
        mode: 'initial',
        topic: 'orders_v2',
        updated: '2026-12-13T14:35:50.654Z',
        complete: true,
        gap: false,
        error: null,
      },
      {
        mode: 'missed',
        topic: 'orders_v2',
        updated: '2026-12-13T14:35:50.662Z',
        complete: true,
        gap: true,
        error: null,
      },
    ],
    automationAllowed: false,
  },
};

describe('v09: decodificación de instantánea IntegrationSnapshot y guardas de contrato', () => {
  it('decodifica muestra válida con readIntegration y diagnóstico reducido (summary/connection null)', () => {
    const ok = decodeIntegrationSnapshotPayloadText(JSON.stringify(SAMPLE_INTEGRATION));
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.data.summary?.orders).toBe(54);
    expect(ok.data.connection?.status).toBe('CONNECTED');

    const reduced = decodeIntegrationSnapshotPayloadText(
      JSON.stringify({
        ...SAMPLE_INTEGRATION,
        stopped: true,
        capabilities: [],
        connection: null,
        services: SAMPLE_INTEGRATION.services.map((s) => ({ ...s, state: 'stopped' })),
        alerts: ['stop'],
        summary: null,
      }),
    );
    expect(reduced.ok).toBe(true);
    if (!reduced.ok) return;
    expect(reduced.data.summary).toBeNull();
    expect(reduced.data.connection).toBeNull();
  });

  it('rechaza commercial=true, source distinto, automationAllowed=true, JSON inválido o campos extra', () => {
    expect(decodeIntegrationSnapshotPayloadText('')).toMatchObject({
      ok: false,
      error: { kind: 'contract_error', clearStaleData: true },
    });
    expect(decodeIntegrationSnapshotPayloadText('{bad')).toMatchObject({
      ok: false,
      error: { kind: 'contract_error', clearStaleData: true },
    });

    for (const invalid of [
      { ...SAMPLE_INTEGRATION, commercial: true },
      { ...SAMPLE_INTEGRATION, source: 'lab' },
      { ...SAMPLE_INTEGRATION, environment: 'production' },
      { ...SAMPLE_INTEGRATION, automationAllowed: true },
      {
        ...SAMPLE_INTEGRATION,
        summary: { ...SAMPLE_INTEGRATION.summary, automationAllowed: true },
      },
      { ...SAMPLE_INTEGRATION, unexpected: 'x' },
    ]) {
      expect(
        decodeIntegrationSnapshotPayloadText(JSON.stringify(invalid)),
      ).toMatchObject({
        ok: false,
        error: { kind: 'contract_error', clearStaleData: true },
      });
    }
  });
});

describe('v09: agregación de obligaciones, estados, presentadores y errores HTTP', () => {
  it('suma múltiples grupos por estado, calcula PENDING+LEASED y distingue summary null vs groups vacío', () => {
    expect(deriveObligationGroupSummary(null)).toEqual({
      unavailable: true,
      workPending: null,
      counts: null,
      groupsWithError: [],
      unknownGroups: [],
    });

    const emptyValid = deriveObligationGroupSummary({
      ...SAMPLE_INTEGRATION.summary!,
      groups: [],
      orders: 0,
      incomplete: 0,
      review: 0,
      cursors: [],
    });
    expect(emptyValid.unavailable).toBe(false);
    expect(emptyValid.workPending).toBe(0);
    expect(emptyValid.counts).toEqual({
      PENDING: 0,
      LEASED: 0,
      DONE: 0,
      FAILED: 0,
      STALE: 0,
      REVIEW: 0,
    });

    const aggregated = deriveObligationGroupSummary({
      ...SAMPLE_INTEGRATION.summary!,
      groups: [
        { status: 'PENDING', error: null, _count: 2 },
        { status: 'LEASED', error: null, _count: 3 },
        { status: 'FAILED', error: 'timeout', _count: 1 },
        { status: 'FAILED', error: 'provider_error', _count: 4 },
        { status: 'REVIEW', error: null, _count: 1 },
        { status: 'DONE', error: null, _count: 55 },
      ],
    });
    expect(aggregated.workPending).toBe(5);
    expect(aggregated.counts?.FAILED).toBe(5);
    expect(aggregated.counts?.DONE).toBe(55);
    expect(aggregated.groupsWithError).toEqual(['timeout', 'provider_error']);
  });

  it('mapea conexión null, UNCERTAIN/REAUTHORIZE/REVOKED, servicios unknown/stopped, alertas y duraciones', () => {
    expect(getSnapshotConnectionPresentation(null)).toMatchObject({
      label: 'Sin información de conexión',
      tone: 'neutral',
    });
    expect(
      getSnapshotConnectionPresentation({
        status: 'UNCERTAIN',
        expiresAt: '2026-12-20T14:35:49.599Z',
        reviewAt: '2026-12-20T14:33:49.599Z',
        renewedAt: null,
      }),
    ).toMatchObject({ label: 'Resultado incierto', tone: 'warning' });
    expect(
      getSnapshotConnectionPresentation({
        status: 'REAUTHORIZE',
        expiresAt: '2026-12-20T14:35:49.599Z',
        reviewAt: '2026-12-20T14:33:49.599Z',
        renewedAt: null,
      }),
    ).toMatchObject({ label: 'Reautorización requerida', tone: 'warning' });
    expect(
      getSnapshotConnectionPresentation({
        status: 'REVOKED',
        expiresAt: '2026-12-20T14:35:49.599Z',
        reviewAt: '2026-12-20T14:33:49.599Z',
        renewedAt: null,
      }),
    ).toMatchObject({ label: 'Revocada', tone: 'danger' });

    expect(getSnapshotServicePresentation({ name: 'sync', state: 'unknown' })).toEqual({
      nameLabel: 'Sincronización',
      stateLabel: 'Desconocido',
      tone: 'neutral',
    });
    expect(getSnapshotServicePresentation({ name: 'missed', state: 'stopped' })).toEqual({
      nameLabel: 'Notificaciones perdidas',
      stateLabel: 'Detenido por corte',
      tone: 'warning',
    });

    expect(getSnapshotCursorModeLabel('missed')).toBe('Notificaciones perdidas');
    expect(getSnapshotAlertPresentation('gap').title).toContain('Cobertura no asegurada');
    expect(getSnapshotAlertPresentation('custom_signal').isKnown).toBe(false);
    expect(getSnapshotCapabilityLabel('orders')).toBe('Consulta de órdenes');
    expect(formatOldestObligationDuration(null)).toBe('No disponible');
    expect(formatOldestObligationDuration(4500)).toBe('4,500 ms (4 s)');
  });

  it('consulta /api/admin/integration sin parámetros y maneja 401/403/404/405 sin cuerpo/503/504 limpiando datos', async () => {
    const okFetch = vi.fn(
      async () => new Response(JSON.stringify(SAMPLE_INTEGRATION), { status: 200 }),
    );
    const ok = await fetchAdminIntegrationSnapshot(
      undefined,
      okFetch as unknown as typeof fetch,
    );
    expect(ok.ok).toBe(true);
    expect(okFetch).toHaveBeenCalledWith(
      '/api/admin/integration',
      expect.objectContaining({ method: 'GET', cache: 'no-store', credentials: 'same-origin' }),
    );

    const errCall = (status: number, body: string) =>
      fetchAdminIntegrationSnapshot(
        undefined,
        vi.fn(async () => new Response(body, { status })) as unknown as typeof fetch,
      );

    expect(await errCall(401, '{"error":"session_required"}')).toMatchObject({
      ok: false,
      error: { kind: 'unauthenticated', needsLogin: true, clearStaleData: true },
    });
    expect(await errCall(403, '{"error":"denied"}')).toMatchObject({
      ok: false,
      error: { kind: 'forbidden', clearStaleData: true },
    });
    expect(await errCall(404, '')).toMatchObject({
      ok: false,
      error: { kind: 'not_found', clearStaleData: true },
    });
    expect(await errCall(405, '')).toMatchObject({
      ok: false,
      error: { kind: 'method_not_allowed', clearStaleData: true },
    });
    expect(await errCall(503, '{"error":"unavailable"}')).toMatchObject({
      ok: false,
      error: { kind: 'unavailable', clearStaleData: true },
    });
    expect(await errCall(504, '')).toMatchObject({
      ok: false,
      error: { kind: 'timeout', clearStaleData: true },
    });
  });

  it('resuelve pestaña inicial preservando v06 por defecto salvo ?vista=monitoreo', () => {
    expect(
      parseSafeIntegrationTab(null, {
        labConnectionEnabled: true,
        contractMonitorEnabled: true,
      }),
    ).toBe('connection');
    expect(
      parseSafeIntegrationTab('monitoreo', {
        labConnectionEnabled: true,
        contractMonitorEnabled: true,
      }),
    ).toBe('monitor');
    expect(
      parseSafeIntegrationTab('automatizaciones', {
        labConnectionEnabled: true,
        contractMonitorEnabled: true,
      }),
    ).toBe('automations');
    expect(
      parseSafeIntegrationTab('automatizaciones', {
        labConnectionEnabled: false,
        contractMonitorEnabled: true,
      }),
    ).toBe('automations');
    expect(
      parseSafeIntegrationTab('consumo', {
        labConnectionEnabled: true,
        contractMonitorEnabled: true,
      }),
    ).toBe('apiUsage');
    expect(
      parseSafeIntegrationTab('valor-arbitrario', {
        labConnectionEnabled: true,
        contractMonitorEnabled: true,
      }),
    ).toBe('connection');
    expect(
      parseSafeIntegrationTab(null, {
        labConnectionEnabled: false,
        contractMonitorEnabled: true,
      }),
    ).toBe('monitor');
  });
});
