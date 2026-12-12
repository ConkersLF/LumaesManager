import { describe, expect, it, vi } from 'vitest';
import {
  createLabListingRule,
  fetchLabGuideBytes,
  loadLabOrders,
  uploadLabGuidePng,
} from './lab-client';
import {
  parseDispatchParam,
  parseInstructionStatusParam,
  parseQueueParam,
} from './bff-guards';
import { DEMO_ORDERS, DEMO_REFERENCE_CLOCK } from './demo-data';

vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [] }) }));

const labEnv = {
  APP_ENV: 'testing', RESOURCE_ENV: 'testing', ML_MODE: 'disabled',
  SIM_BASE_URL: 'http://wiremock:8080', SIM_KEY: 'fixture',
};

describe('Proxy seguro de guías PNG', () => {
  it('rechaza identificadores inválidos o con extensión antes de llamar a NestJS', async () => {
    let called = false;
    const fakeFetch: typeof fetch = async () => {
      called = true;
      return new Response();
    };

    const withExt = await fetchLabGuideBytes('sim-listing-1-v1.png', fakeFetch);
    expect(withExt.status).toBe(404);
    expect(called).toBe(false);

    const traversal = await fetchLabGuideBytes('../secret', fakeFetch);
    expect(traversal.status).toBe(404);
    expect(called).toBe(false);
  });

  it('retransmite bytes PNG, Content-Type, status y x-request-id desde NestJS', async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    let requestedUrl = '';
    const fakeFetch: typeof fetch = async (input) => {
      requestedUrl = String(input);
      return new Response(pngBytes, {
        status: 200,
        headers: {
          'content-type': 'image/png',
          'x-request-id': 'req-123',
        },
      });
    };

    const res = await fetchLabGuideBytes('sim-listing-1-v1', fakeFetch, {
      ...labEnv, LUMAES_API_BASE_URL: 'http://api:3001',
    });

    expect(requestedUrl).toBe('http://api:3001/api/v1/lab/guides/sim-listing-1-v1');
    expect(res.status).toBe(200);
    expect(res.contentType).toBe('image/png');
    expect(res.requestId).toBe('req-123');
    expect(new Uint8Array(res.body)).toEqual(pngBytes);
  });

  it('conserva 404 del backend cuando la guía no existe', async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ statusCode: 404 }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      });

    const res = await fetchLabGuideBytes('sim-listing-99-v1', fakeFetch, {
      ...labEnv, LUMAES_API_BASE_URL: 'http://api:3001',
    });
    expect(res.status).toBe(404);
  });
});

describe('Escritura de guías y reglas en servidor con x-lab-key', () => {
  it('envía x-lab-key y bytes PNG a POST /api/v1/lab/guides', async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    let seenHeaders: Headers | undefined;
    let seenUrl = '';
    const fakeFetch: typeof fetch = async (input, init) => {
      seenUrl = String(input);
      seenHeaders = new Headers(init?.headers);
      return new Response(
        JSON.stringify({
          id: 'upload-abc-v1',
          guidePath: '/api/v1/lab/guides/upload-abc-v1',
        }),
        { status: 201, headers: { 'x-request-id': 'req-up-1' } },
      );
    };

    const res = await uploadLabGuidePng(pngBytes, fakeFetch, {
      ...labEnv, SIM_KEY: 'clave-secreta',
      LUMAES_API_BASE_URL: 'http://api:3001',
    });
    expect(seenUrl).toBe('http://api:3001/api/v1/lab/guides');
    expect(seenHeaders?.get('x-lab-key')).toBe('clave-secreta');
    expect(seenHeaders?.get('content-type')).toBe('image/png');
    expect(res.status).toBe(201);
    expect(res.data?.id).toBe('upload-abc-v1');
    expect(res.requestId).toBe('req-up-1');
  });

  it('conserva 409 y correlación cuando la regla ya existe', async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ statusCode: 409 }), {
        status: 409,
        headers: { 'x-request-id': 'req-dup-409' },
      });

    const res = await createLabListingRule(
      {
        id: 'sim-listing-1',
        sku: 'SIM-1',
        name: 'Duplicado',
        variants: { 'sin-grabado': false },
      },
      fakeFetch,
      { ...labEnv, SIM_KEY: 'clave-secreta', LUMAES_API_BASE_URL: 'http://api:3001' },
    );
    expect(res.status).toBe(409);
    expect(res.requestId).toBe('req-dup-409');
    expect(res.errorMessage).toContain('sim-listing-1');
  });
});

describe('Filtros BFF para Urgentes, despacho compuesto y guardias', () => {
  it('valida parámetros de cola, despacho e instrucción', () => {
    expect(parseQueueParam('urgent')).toBe('urgent');
    expect(parseQueueParam('invalid')).toBe('all');
    expect(parseDispatchParam('near_deadline')).toBe('near_deadline');
    expect(parseDispatchParam('bogus')).toBe('all');
    expect(parseInstructionStatusParam('confirmed')).toBe('confirmed');
    expect(parseInstructionStatusParam('unknown')).toBe('');
  });

  it('combina vencidos y próximos a vencer sin duplicar filas y priorizando vencidos', async () => {
    const overdueOrder = DEMO_ORDERS.find((o) => o.id === 'demo-order-ship-overdue')!;
    const nearOrder = DEMO_ORDERS.find((o) => o.id === 'demo-order-ship-near')!;
    const seenUrls: string[] = [];

    const fakeFetch: typeof fetch = async (input) => {
      const url = String(input);
      seenUrls.push(url);
      if (url.includes('queue=overdue')) {
        return new Response(
          JSON.stringify({
            items: [overdueOrder, nearOrder],
            nextCursor: null,
            generatedAt: DEMO_REFERENCE_CLOCK,
          }),
          { status: 200, headers: { 'x-request-id': 'req-over' } },
        );
      }
      return new Response(
        JSON.stringify({
          items: [nearOrder],
          nextCursor: null,
          generatedAt: DEMO_REFERENCE_CLOCK,
        }),
        { status: 200, headers: { 'x-request-id': 'req-near' } },
      );
    };

    const page1 = await loadLabOrders(
      { queue: 'urgent', limit: 1 },
      fakeFetch,
      { ...labEnv, LUMAES_API_BASE_URL: 'http://api:3001' },
    );

    expect(seenUrls.some((u) => u.includes('queue=overdue'))).toBe(true);
    expect(seenUrls.some((u) => u.includes('queue=near_deadline'))).toBe(true);
    expect(page1.ok).toBe(true);
    if (!page1.ok) return;
    expect(page1.result.data.items.map((o) => o.id)).toEqual([
      'demo-order-ship-overdue',
    ]);
    expect(page1.result.data.nextCursor).toBeTruthy();

    const page2 = await loadLabOrders(
      { queue: 'urgent', limit: 1, cursor: page1.result.data.nextCursor! },
      fakeFetch,
      { ...labEnv, LUMAES_API_BASE_URL: 'http://api:3001' },
    );
    expect(page2.ok).toBe(true);
    if (!page2.ok) return;
    expect(page2.result.data.items.map((o) => o.id)).toEqual(['demo-order-ship-near']);
    expect(page2.result.data.nextCursor).toBeNull();
  });

  it('filtra combinaciones de cola y despacho en el BFF sin alterar contratos backend', async () => {
    const overdueOrder = DEMO_ORDERS.find((o) => o.id === 'demo-order-ship-overdue')!;
    const nearOrder = DEMO_ORDERS.find((o) => o.id === 'demo-order-ship-near')!;

    const fakeFetch: typeof fetch = async (input) => {
      const url = String(input);
      expect(url).toContain('queue=needs_review');
      expect(url).not.toContain('dispatch=');
      return new Response(
        JSON.stringify({
          items: [overdueOrder, nearOrder],
          nextCursor: null,
          generatedAt: DEMO_REFERENCE_CLOCK,
        }),
        { status: 200 },
      );
    };

    const res = await loadLabOrders(
      { queue: 'needs_review', dispatch: 'near_deadline', limit: 20 },
      fakeFetch,
      { ...labEnv, LUMAES_API_BASE_URL: 'http://api:3001' },
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.result.data.items.map((o) => o.id)).toEqual(['demo-order-ship-near']);
  });
});
