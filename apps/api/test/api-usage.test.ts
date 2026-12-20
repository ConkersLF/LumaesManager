import { createHash, randomBytes, randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import {
  mexicoYmdToUtcMidnightIso,
  parseApiUsageQuery,
  readApiUsageReport,
  resolveMexicoPeriodBounds,
} from '@lumaes/contracts';
import { databaseUrl } from '@lumaes/config';
import { openDatabase } from '@lumaes/database';
import { hashPassword, ownerBusiness, ownerRole } from '@lumaes/database/dist/admin';
import {
  aggregateApiUsageReport,
  computeLatencyStats,
  DEFAULT_TESTING_INSTALLATION_ID,
  fetchApiUsageReportFromDb,
  type RawApiAuditRow,
  registerApiUsage,
} from '../src/admin-api-usage';
import { buildSyntheticApiUsageFixtures } from '../src/api-usage-fixtures';

const FIXED_NOW = new Date('2026-12-17T19:00:00.000Z'); // 2026-12-17 13:00 America/Mexico_City

function makeSampleRows(): RawApiAuditRow[] {
  return buildSyntheticApiUsageFixtures({
    installationId: DEFAULT_TESTING_INSTALLATION_ID,
    businessId: ownerBusiness,
    now: FIXED_NOW,
  }).map((r, i) => ({
    ...r,
    id: String(i + 1),
  }));
}

describe('F13.7.1A: validación de filtros y clasificación de consumo API', () => {
  it('rechaza parámetros desconocidos, repetidos, rutas dinámicas y rangos inválidos', () => {
    for (const qs of [
      'preset=invalid',
      'preset=today&from=2026-12-17',
      'preset=custom&from=2026-12-17',
      'preset=custom&from=2026-12-18&to=2026-12-17',
      'preset=custom&from=2025-01-01&to=2026-12-17',
      'preset=today&preset=yesterday',
      'preset=today&installationId=123',
      'preset=today&seller=99',
      'preset=today&endpoint=/orders/12345678',
      'preset=today&endpoint=/orders/1?foo=bar',
      'preset=today&limit=25',
      'preset=today&page=0',
      'preset=today&page=501',
      'preset=today&httpStatus=999',
      'preset=today&method=DELETE',
      'preset=today&component=unknown',
    ]) {
      expect(() => parseApiUsageQuery(new URLSearchParams(qs), FIXED_NOW)).toThrow();
    }
  });

  it('resuelve correctamente límites diarios y cambio de año en mes calendario America/Mexico_City', () => {
    const today = resolveMexicoPeriodBounds('today', null, null, FIXED_NOW);
    expect(today.fromYmd).toBe('2026-12-17');
    expect(today.fromUtc).toBe('2026-12-17T06:00:00.000Z');
    expect(today.toUtc).toBe('2026-12-18T06:00:00.000Z');

    const yesterday = resolveMexicoPeriodBounds('yesterday', null, null, FIXED_NOW);
    expect(yesterday.fromYmd).toBe('2026-12-16');
    expect(yesterday.fromUtc).toBe('2026-12-16T06:00:00.000Z');
    expect(yesterday.toUtc).toBe('2026-12-17T06:00:00.000Z');

    const month = resolveMexicoPeriodBounds('month', null, null, FIXED_NOW);
    expect(month.fromYmd).toBe('2026-12-01');
    expect(month.toYmd).toBe('2026-12-31');
    expect(month.fromUtc).toBe(mexicoYmdToUtcMidnightIso('2026-12-01'));
    expect(month.toUtc).toBe(mexicoYmdToUtcMidnightIso('2027-01-01'));
  });

  it('concilia sin doble contabilización, preserva HTTP 200 + rechazo local y clasifica errores', () => {
    const rows = makeSampleRows();
    const query = parseApiUsageQuery(new URLSearchParams('preset=last30'), FIXED_NOW);
    const report = aggregateApiUsageReport(rows, query, {
      activeInstallationId: DEFAULT_TESTING_INSTALLATION_ID,
      activeBusinessId: ownerBusiness,
    });

    // External confirmed calls inside last30: 12 (`yesterday 23:30 Mexico`, `today`, `4d`, `14d`),
    // NOT 45d external call and NOT counting duplicate oauth/oauth_internal or blocked/uncertain rows.
    expect(report.indicators.confirmedExternal).toBe(12);
    expect(report.indicators.internalObservations).toBe(4);
    expect(report.indicators.blocked).toBe(3);
    expect(report.indicators.uncertain).toBe(2);
    expect(report.indicators.httpSuccess).toBe(7);
    expect(report.indicators.httpSuccessWithLocalRejection).toBe(2);
    expect(report.indicators.httpErrors).toBe(5);
    expect(report.indicators.authErrors).toBe(1);
    expect(report.indicators.permissionErrorsProvider).toBe(1);
    expect(report.indicators.rateLimitErrors).toBe(1);
    expect(report.indicators.providerErrors).toBe(2); // 500 + 503
    expect(report.indicators.localErrors).toBe(5); // 3 blocked + 2 local reject after HTTP 200
    expect(report.indicators.permissionErrorsLocal).toBe(5);

    // Reconciliation invariants between global KPIs and endpoint breakdown table:
    const sumConfirmed = report.byEndpoint.reduce((s, r) => s + r.confirmedExternal, 0);
    const sumBlocked = report.byEndpoint.reduce((s, r) => s + r.blocked, 0);
    const sumUncertain = report.byEndpoint.reduce((s, r) => s + r.uncertain, 0);
    const sumSuccess = report.byEndpoint.reduce((s, r) => s + r.httpSuccess, 0);
    const sumErrors = report.byEndpoint.reduce((s, r) => s + r.httpErrors, 0);
    expect(sumConfirmed).toBe(report.indicators.confirmedExternal);
    expect(sumBlocked).toBe(report.indicators.blocked);
    expect(sumUncertain).toBe(report.indicators.uncertain);
    expect(sumSuccess).toBe(report.indicators.httpSuccess);
    expect(sumErrors).toBe(report.indicators.httpErrors);

    expect(report.integrationState.providerQuota.message).toBe('Límite del proveedor: no acreditado');
    expect(report.integrationState.authorized).toBe(false);
    expect(report.integrationState.tokensCustodied).toBe(0);
    expect(report.integrationState.pendingOAuthIncident?.code).toBe('scope_unexpected');
  });

  it('asigna eventos de 23:30 America/Mexico_City (05:30Z UTC siguiente) a Ayer y no a Hoy', () => {
    const rows = makeSampleRows();
    const todayReport = aggregateApiUsageReport(
      rows,
      parseApiUsageQuery(new URLSearchParams('preset=today'), FIXED_NOW),
      { activeInstallationId: DEFAULT_TESTING_INSTALLATION_ID, activeBusinessId: ownerBusiness },
    );
    const yesterdayReport = aggregateApiUsageReport(
      rows,
      parseApiUsageQuery(new URLSearchParams('preset=yesterday'), FIXED_NOW),
      { activeInstallationId: DEFAULT_TESTING_INSTALLATION_ID, activeBusinessId: ownerBusiness },
    );

    // Yesterday 23:30 Mexico (05:30Z on Dec 17 UTC) is 403 on /orders/{id}
    expect(todayReport.indicators.permissionErrorsProvider).toBe(0);
    expect(yesterdayReport.indicators.permissionErrorsProvider).toBe(1);
    expect(yesterdayReport.indicators.confirmedExternal).toBe(3); // 23:30 403 + /users/me 200 + /orders/search 200
    expect(todayReport.indicators.confirmedExternal).toBe(4); // oauth 200 rej + /orders/{id} 00:15 + /messages 200 + /orders/search 429
  });

  it('aísla instalaciones y negocios ajenos, pagina correctamente y separa api_audit_fallback', () => {
    const own = makeSampleRows();
    const foreign: RawApiAuditRow = {
      ...own[0]!,
      id: '999',
      installationId: randomUUID(),
      httpStatus: 200,
    };
    const otherBusiness: RawApiAuditRow = {
      ...own[0]!,
      id: '1000',
      businessId: randomUUID(),
      httpStatus: 500,
    };
    const fallbackRow: RawApiAuditRow = {
      ...own[0]!,
      id: '1001',
      component: 'api_audit_fallback',
      httpStatus: null,
      blockReason: 'audit_db_unavailable',
      correlationId: 'sim-fallback-secret-like-token-value-12345',
    };

    const report = aggregateApiUsageReport(
      [...own, foreign, otherBusiness, fallbackRow],
      parseApiUsageQuery(new URLSearchParams('preset=last30&limit=10&page=1'), FIXED_NOW),
      { activeInstallationId: DEFAULT_TESTING_INSTALLATION_ID, activeBusinessId: ownerBusiness },
    );

    expect(report.indicators.confirmedExternal).toBe(12);
    expect(report.indicators.fallbackCount).toBe(1);
    expect(report.events.rows.length).toBe(10);
    expect(report.events.total).toBe(22);
    const p3 = aggregateApiUsageReport(
      [...own, fallbackRow],
      parseApiUsageQuery(new URLSearchParams('preset=last30&limit=10&page=3'), FIXED_NOW),
      { activeInstallationId: DEFAULT_TESTING_INSTALLATION_ID, activeBusinessId: ownerBusiness },
    );
    expect(p3.events.rows.length).toBe(2);
    expect(
      report.events.rows.some((r) => r.sanitizedCorrelation.includes('…')),
    ).toBe(true);
  });

  it('calcula promedio, mediana y percentil 95 exactos y maneja estado vacío', () => {
    expect(computeLatencyStats([])).toEqual({ avg: null, median: null, p95: null });
    expect(computeLatencyStats([445, 387])).toEqual({ avg: 416, median: 416, p95: 445 });
    expect(computeLatencyStats([100, 200, 300, 400, 1000])).toEqual({
      avg: 400,
      median: 300,
      p95: 1000,
    });

    const empty = aggregateApiUsageReport(
      [],
      parseApiUsageQuery(new URLSearchParams('preset=today'), FIXED_NOW),
      { activeInstallationId: DEFAULT_TESTING_INSTALLATION_ID, activeBusinessId: ownerBusiness },
    );
    expect(empty.indicators.confirmedExternal).toBe(0);
    expect(empty.indicators.avgLatencyMs).toBeNull();
    expect(empty.indicators.medianLatencyMs).toBeNull();
    expect(empty.indicators.p95LatencyMs).toBeNull();
    expect(empty.indicators.lastOperation).toBeNull();
    expect(empty.byEndpoint).toEqual([]);
    expect(empty.events.rows).toEqual([]);
    expect(empty.integrationState.pendingOAuthIncident).toBeNull();
    expect(() => readApiUsageReport(empty)).not.toThrow();
  });

  it('protege ruta API frente a métodos de escritura, ausencia de sesión, cabeceras inyectadas y fuera de ambiente privado', async () => {
    const app = Fastify();
    const fakeDb = {} as Parameters<typeof registerApiUsage>[1];
    registerApiUsage(app, fakeDb);

    const oldEnv = process.env.FRONTEND_TEST;
    try {
      process.env.FRONTEND_TEST = 'private';
      const unauth = await app.inject({ method: 'GET', url: '/admin/api-usage?preset=today' });
      expect([401, 403]).toContain(unauth.statusCode);

      const postDeny = await app.inject({ method: 'POST', url: '/admin/api-usage' });
      expect(postDeny.statusCode).toBe(404);

      const badHeader = await app.inject({
        method: 'GET',
        url: '/admin/api-usage?preset=today',
        headers: { 'x-user-id': 'attacker', cookie: `lumaes_session=${'a'.repeat(43)}` },
      });
      expect(badHeader.statusCode).toBe(403);

      process.env.FRONTEND_TEST = 'off';
      const offEnv = await app.inject({
        method: 'GET',
        url: '/admin/api-usage?preset=today',
        headers: { cookie: `lumaes_session=${'a'.repeat(43)}` },
      });
      expect(offEnv.statusCode).toBe(403);
    } finally {
      process.env.FRONTEND_TEST = oldEnv;
      await app.close();
    }
  });

  it('valida lectura SQL de solo lectura con rol lumaes_audit_ro y aislamiento en PostgreSQL cuando la extensión está activa', async () => {
    let url: string;
    try {
      url = databaseUrl();
    } catch {
      return;
    }
    const db = openDatabase(url);
    try {
      const reg = await db.$queryRaw<Array<{ ok: boolean }>>`
        SELECT to_regclass('public."ApiUsageAudit"') IS NOT NULL AS ok
      `;
      if (!reg[0]?.ok) return;

      const privs = await db.$queryRaw<
        Array<{ ro_select: boolean; ro_insert: boolean; app_update: boolean; app_delete: boolean }>
      >`
        SELECT
          has_table_privilege('lumaes_audit_ro', 'public."ApiUsageAudit"', 'SELECT') AS ro_select,
          has_table_privilege('lumaes_audit_ro', 'public."ApiUsageAudit"', 'INSERT') AS ro_insert,
          has_table_privilege('lumaes_app', 'public."ApiUsageAudit"', 'UPDATE') AS app_update,
          has_table_privilege('lumaes_app', 'public."ApiUsageAudit"', 'DELETE') AS app_delete
      `;
      expect(privs[0]).toEqual({
        ro_select: true,
        ro_insert: false,
        app_update: false,
        app_delete: false,
      });

      // Verify runtime read-only role transaction rejects write attempts inside DB.
      await expect(
        db.$transaction(async (tx) => {
          await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
          await tx.$executeRawUnsafe('SET LOCAL ROLE lumaes_audit_ro');
          await tx.$executeRaw`
            INSERT INTO public."ApiUsageAudit"(installation_id,business_id,environment,synthetic,operation,method,normalized_path,duration_ms,component,correlation_id)
            VALUES(${DEFAULT_TESTING_INSTALLATION_ID}::uuid,${ownerBusiness}::uuid,'testing',true,'probe','GET','/users/me',1,'egress_blocked','probe-ro-deny')
          `;
        }),
      ).rejects.toThrow();

      // Verify live DB query when an OWNER session is temporarily created for test verification.
      const login = `audit-ro-test-${randomUUID()}`;
      const password = `test-pass-${randomUUID()}-12345`;
      const role = await db.role.upsert({ where: { code: ownerRole }, create: { code: ownerRole }, update: {} });
      const user = await db.user.create({
        data: {
          businessId: ownerBusiness,
          login,
          active: true,
          passwordHash: await hashPassword(password),
          roles: { create: { roleId: role.id } },
        },
      });
      const rawSession = randomBytes(32).toString('base64url');
      const digest = createHash('sha256').update(rawSession).digest('hex');
      const runtimePrefix = process.env.SIM_BASE_URL ? 'lumaes-testing-sim' : 'lumaes-testing-off';
      await db.adminSession.create({
        data: {
          digest,
          userId: user.id,
          scope: runtimePrefix,
          idleUntil: new Date(Date.now() + 600000),
          expiresAt: new Date(Date.now() + 600000),
        },
      });

      const oldEnv = process.env.FRONTEND_TEST;
      try {
        const report = await fetchApiUsageReportFromDb(
          db,
          parseApiUsageQuery(new URLSearchParams('preset=last30'), FIXED_NOW),
          digest,
          { useReadOnlyRole: true, enforceFrontendPin: false },
        );
        expect(report.readOnly).toBe(true);
        expect(report.commercial).toBe(false);
        expect(report.integrationState.providerQuota.message).toBe('Límite del proveedor: no acreditado');

        // Revoked OWNER session must be rejected cleanly with 403.
        await db.adminSession.update({ where: { digest }, data: { revokedAt: new Date() } });
        await expect(
          fetchApiUsageReportFromDb(
            db,
            parseApiUsageQuery(new URLSearchParams('preset=last30'), FIXED_NOW),
            digest,
            { useReadOnlyRole: true, enforceFrontendPin: false },
          ),
        ).rejects.toMatchObject({ statusCode: 403 });

        // Database error during report lookup returns sanitized 503 with no secret body.
        const outageApp = Fastify();
        const failingDb = {
          adminSession: {
            findFirst: async () => {
              throw Error('ECONNREFUSED postgres-testing');
            },
          },
        } as unknown as Parameters<typeof registerApiUsage>[1];
        registerApiUsage(outageApp, failingDb);
        try {
          process.env.FRONTEND_TEST = 'private';
          const dbFailRes = await outageApp.inject({
            method: 'GET',
            url: '/admin/api-usage?preset=today',
            headers: { cookie: `lumaes_session=${rawSession}` },
          });
          expect(dbFailRes.statusCode).toBe(503);
          expect(dbFailRes.body).toBe('');
        } finally {
          await outageApp.close();
        }
      } finally {
        process.env.FRONTEND_TEST = oldEnv;
        await db.adminSession.updateMany({ where: { digest }, data: { revokedAt: new Date() } });
        await db.user.updateMany({ where: { id: user.id }, data: { active: false } });
      }
    } finally {
      await db.$disconnect();
    }
  });
});
