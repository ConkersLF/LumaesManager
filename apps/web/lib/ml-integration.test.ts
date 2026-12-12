import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  deriveConnectionCapabilities,
  formatIntegrationDate,
  getConnectionViewMeta,
  isHistoricalConnection,
  ML_CONNECTION_STATUSES,
  parseConnectionSummaryText,
  sanitizeErrorCategory,
  validateFixedOAuthStartUrl,
  validateOAuthStartResponseText,
} from './ml-integration';
import { isMlIntegrationAuthorizedServer } from './ml-integration-server';

const VALID_CONNECTED_ROW = {
  status: 'CONNECTED',
  provider: 'oauthfake',
  environment: 'testing',
  seller: 101,
  authorizedAt: '2026-12-12T18:00:00.000Z',
  renewedAt: null,
  expiresAt: '2026-12-12T19:00:00.000Z',
  reviewAt: '2026-12-12T18:58:00.000Z',
  scope: 'read',
  error: null,
  endedAt: null,
  reauthorize: false,
  commercial: false,
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('v06: parser estricto del resumen GET/POST /auth/mercadolibre/connection', () => {
  it('acepta resumen mínimo DISCONNECTED sin fila', () => {
    const res = parseConnectionSummaryText(
      JSON.stringify({ status: 'DISCONNECTED', reauthorize: false, commercial: false }),
    );
    expect(res).toEqual({
      ok: true,
      summary: {
        hasRow: false,
        status: 'DISCONNECTED',
        reauthorize: false,
        commercial: false,
      },
    });
    if (res.ok) {
      expect(isHistoricalConnection(res.summary)).toBe(false);
    }
  });

  it('acepta resumen completo para los 9 estados válidos y diferencia históricos con endedAt', () => {
    for (const status of ML_CONNECTION_STATUSES) {
      const isReauth = ['REFRESH_UNCERTAIN', 'REAUTHORIZATION_REQUIRED', 'REVOKED'].includes(
        status,
      );
      const endedAt =
        status === 'DISCONNECTED' || status === 'REVOKED'
          ? '2026-12-12T18:05:00.000Z'
          : null;
      const error =
        status === 'REFRESH_UNCERTAIN'
          ? 'abandoned'
          : status === 'REAUTHORIZATION_REQUIRED'
            ? 'invalid_grant'
            : status === 'ERROR'
              ? 'crypto'
              : null;

      const parsed = parseConnectionSummaryText(
        JSON.stringify({
          ...VALID_CONNECTED_ROW,
          status,
          reauthorize: isReauth,
          endedAt,
          error,
        }),
      );
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(parsed.summary.hasRow).toBe(true);
        expect(parsed.summary.status).toBe(status);
        expect(isHistoricalConnection(parsed.summary)).toBe(
          status === 'DISCONNECTED' || status === 'REVOKED',
        );
      }
    }
  });

  it('rechaza cuerpos vacíos, JSON malformado, AUTHORIZATION_PENDING y estados desconocidos', () => {
    expect(parseConnectionSummaryText('')).toEqual({ ok: false, reason: 'empty' });
    expect(parseConnectionSummaryText('   ')).toEqual({ ok: false, reason: 'empty' });
    expect(parseConnectionSummaryText('{')).toEqual({ ok: false, reason: 'invalid_json' });
    expect(
      parseConnectionSummaryText(
        JSON.stringify({
          status: 'AUTHORIZATION_PENDING',
          reauthorize: false,
          commercial: false,
        }),
      ),
    ).toEqual({ ok: false, reason: 'unknown_status' });
    expect(
      parseConnectionSummaryText(
        JSON.stringify({
          status: 'ACTIVE_COMMERCIAL',
          reauthorize: false,
          commercial: false,
        }),
      ),
    ).toEqual({ ok: false, reason: 'unknown_status' });
  });

  it('rechaza commercial distinto de false, proveedor/ambiente no ficticios y propiedades extras', () => {
    expect(
      parseConnectionSummaryText(
        JSON.stringify({ ...VALID_CONNECTED_ROW, commercial: true }),
      ),
    ).toEqual({ ok: false, reason: 'incompatible_commercial' });

    expect(
      parseConnectionSummaryText(
        JSON.stringify({ ...VALID_CONNECTED_ROW, provider: 'mercadolibre' }),
      ),
    ).toEqual({ ok: false, reason: 'incompatible_commercial' });

    expect(
      parseConnectionSummaryText(
        JSON.stringify({ ...VALID_CONNECTED_ROW, environment: 'production' }),
      ),
    ).toEqual({ ok: false, reason: 'incompatible_commercial' });

    expect(
      parseConnectionSummaryText(
        JSON.stringify({
          ...VALID_CONNECTED_ROW,
          access_token: 'fixture-a-secret',
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid_contract' });
  });

  it('rechaza conversiones de tipo, fechas imposibles y combinaciones inconsistentes', () => {
    expect(
      parseConnectionSummaryText(
        JSON.stringify({ ...VALID_CONNECTED_ROW, seller: '101' }),
      ),
    ).toEqual({ ok: false, reason: 'invalid_contract' });

    expect(
      parseConnectionSummaryText(
        JSON.stringify({ status: 'CONNECTED', reauthorize: false, commercial: false }),
      ),
    ).toEqual({ ok: false, reason: 'invalid_contract' });

    expect(
      parseConnectionSummaryText(
        JSON.stringify({ ...VALID_CONNECTED_ROW, reauthorize: true }),
      ),
    ).toEqual({ ok: false, reason: 'invalid_contract' });

    expect(
      parseConnectionSummaryText(
        JSON.stringify({
          ...VALID_CONNECTED_ROW,
          endedAt: '2026-12-12T18:05:00.000Z',
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid_contract' });

    expect(
      parseConnectionSummaryText(
        JSON.stringify({
          ...VALID_CONNECTED_ROW,
          authorizedAt: '2026-02-30T18:00:00.000Z',
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid_contract' });
  });
});

describe('v06: validación de destino fijo POST /auth/mercadolibre/start', () => {
  it('acepta exactamente http://oauthfake:8080/authorization con consulta preservada', () => {
    const url =
      'http://oauthfake:8080/authorization?response_type=code&client_id=fixture-f05&redirect_uri=http%3A%2F%2Fweb%3A3000%2Fauth%2Fmercadolibre%2Fcallback&state=S&code_challenge=C&code_challenge_method=S256';
    expect(validateFixedOAuthStartUrl(url)).toBe(url);
    expect(validateOAuthStartResponseText(JSON.stringify({ url }))).toEqual({
      ok: true,
      url,
    });
  });

  it('rechaza respuestas con propiedades extra o destino distinto al fijo autorizado', () => {
    expect(validateOAuthStartResponseText('')).toEqual({ ok: false, reason: 'empty' });
    expect(
      validateOAuthStartResponseText(
        JSON.stringify({
          url: 'http://oauthfake:8080/authorization?state=a',
          commercial: false,
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid_shape' });

    const maliciousUrls = [
      'https://oauthfake:8080/authorization?state=a',
      'http://evil.invalid/authorization?state=a',
      'http://oauthfake:9090/authorization?state=a',
      'http://oauthfake:8080/other?state=a',
      'http://user:pass@oauthfake:8080/authorization?state=a',
      'http://oauthfake:8080/authorization?state=a#fragment',
      'http://oauthfake:8080/authorization',
      'javascript:alert(1)',
    ];

    for (const candidate of maliciousUrls) {
      expect(validateFixedOAuthStartUrl(candidate)).toBeNull();
      expect(
        validateOAuthStartResponseText(JSON.stringify({ url: candidate })),
      ).toEqual({ ok: false, reason: 'invalid_url' });
    }
  });
});

describe('v06: acciones por estado, saneado de errores y diferenciación de nulos', () => {
  it('bloquea toda mutación en 404 sin custodia, 401, 403, 503 y UNKNOWN', () => {
    for (const viewKind of [
      'LOADING',
      'NO_VAULT',
      'UNAUTHENTICATED',
      'FORBIDDEN',
      'UNAVAILABLE',
      'UNKNOWN',
    ] as const) {
      const caps = deriveConnectionCapabilities(null, viewKind);
      expect(caps.canAuthorize).toBe(false);
      expect(caps.canDisconnect).toBe(false);
      expect(caps.showDetailsGrid).toBe(false);
    }
    expect(deriveConnectionCapabilities(null, 'NO_VAULT').custodyAvailable).toBe(false);
    expect(getConnectionViewMeta('NO_VAULT', null).title).toBe('Custodia no disponible');
    expect(getConnectionViewMeta('UNAVAILABLE', null, 'disconnect').alert?.text).toContain(
      'Actualizar estado',
    );
  });

  it('respeta acciones exactas por estado del contrato', () => {
    const base = parseConnectionSummaryText(JSON.stringify(VALID_CONNECTED_ROW));
    expect(base.ok).toBe(true);
    if (!base.ok || !base.summary.hasRow) return;

    expect(deriveConnectionCapabilities(base.summary, 'CONNECTED')).toMatchObject({
      canAuthorize: false,
      canDisconnect: true,
      showDetailsGrid: true,
      isHistorical: false,
    });

    const disconnectedMin = parseConnectionSummaryText(
      JSON.stringify({ status: 'DISCONNECTED', reauthorize: false, commercial: false }),
    );
    expect(disconnectedMin.ok).toBe(true);
    if (disconnectedMin.ok) {
      expect(deriveConnectionCapabilities(disconnectedMin.summary, 'DISCONNECTED')).toMatchObject({
        canAuthorize: true,
        authorizeLabel: 'Autorizar prueba',
        canDisconnect: false,
        showDetailsGrid: true,
      });
    }

    const reauthFalse = parseConnectionSummaryText(
      JSON.stringify({
        ...VALID_CONNECTED_ROW,
        status: 'REAUTHORIZATION_REQUIRED',
        reauthorize: false,
        error: 'invalid_grant',
      }),
    );
    expect(reauthFalse.ok).toBe(true);
    if (reauthFalse.ok) {
      expect(
        deriveConnectionCapabilities(reauthFalse.summary, 'REAUTHORIZATION_REQUIRED'),
      ).toMatchObject({
        canAuthorize: false,
        canDisconnect: true,
      });
    }

    const reauthTrue = parseConnectionSummaryText(
      JSON.stringify({
        ...VALID_CONNECTED_ROW,
        status: 'REFRESH_UNCERTAIN',
        reauthorize: true,
        error: 'abandoned',
      }),
    );
    expect(reauthTrue.ok).toBe(true);
    if (reauthTrue.ok) {
      expect(
        deriveConnectionCapabilities(reauthTrue.summary, 'REFRESH_UNCERTAIN'),
      ).toMatchObject({
        canAuthorize: true,
        authorizeLabel: 'Reautorizar prueba',
        canDisconnect: true,
      });
    }
  });

  it('sanea error via lista permitida y diferencia null de ausencia', () => {
    expect(sanitizeErrorCategory('invalid_grant')?.isKnown).toBe(true);
    expect(sanitizeErrorCategory('abandoned')?.isKnown).toBe(true);
    expect(sanitizeErrorCategory('raw sql leak stack trace')?.label).toBe(
      'Categoría no clasificada (omitida por seguridad)',
    );
    expect(formatIntegrationDate(null, 'Sin renovación registrada')).toBe(
      'Sin renovación registrada',
    );
    expect(formatIntegrationDate(undefined, 'Sin renovación registrada')).toBe(
      'Sin registro',
    );
  });
});

describe('v06: aislamiento de perfil servidor (testing + fixture + web:3000)', () => {
  const mkHeaders = (host: string | null) => ({
    get: (name: string) => (name.toLowerCase() === 'host' ? host : null),
  });

  it('permite solo perfil testing con simulación, F05_ENABLED=fixture y host web:3000', () => {
    vi.stubEnv('APP_ENV', 'testing');
    vi.stubEnv('RESOURCE_ENV', 'testing');
    vi.stubEnv('ML_MODE', 'disabled');
    vi.stubEnv('SIM_BASE_URL', 'http://wiremock:8080');
    vi.stubEnv('SIM_KEY', 'fixture');
    vi.stubEnv('F05_ENABLED', 'fixture');

    expect(isMlIntegrationAuthorizedServer(mkHeaders('web:3000'))).toBe(true);
    expect(isMlIntegrationAuthorizedServer(mkHeaders('localhost:3000'))).toBe(false);
    expect(isMlIntegrationAuthorizedServer(mkHeaders(null))).toBe(false);
  });

  it('deniega development, producción y ausencia de F05_ENABLED=fixture', () => {
    vi.stubEnv('APP_ENV', 'development');
    vi.stubEnv('RESOURCE_ENV', 'development');
    vi.stubEnv('ML_MODE', 'disabled');
    vi.stubEnv('SIM_BASE_URL', 'http://wiremock:8080');
    vi.stubEnv('SIM_KEY', 'fixture');
    vi.stubEnv('F05_ENABLED', 'fixture');
    expect(isMlIntegrationAuthorizedServer(mkHeaders('web:3000'))).toBe(false);

    vi.stubEnv('APP_ENV', 'production');
    vi.stubEnv('RESOURCE_ENV', 'production');
    expect(isMlIntegrationAuthorizedServer(mkHeaders('web:3000'))).toBe(false);

    vi.stubEnv('APP_ENV', 'testing');
    vi.stubEnv('RESOURCE_ENV', 'testing');
    vi.stubEnv('F05_ENABLED', '');
    expect(isMlIntegrationAuthorizedServer(mkHeaders('web:3000'))).toBe(false);
  });
});
