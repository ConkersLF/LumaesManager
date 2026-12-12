import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDatabase } from '../src';
import { readConfig, databaseUrl, requireTesting } from '../../config/src';

requireTesting();
const db = openDatabase(databaseUrl());
const businessId = randomUUID();
const accountId = randomUUID();
const order = {
  accountId,
  externalRef: 'ONE',
  commercialStatus: 'fixture',
  total: '10.05',
  soldAt: new Date(),
};
const event = {
  accountId,
  eventKey: 'A',
  resourceRef: 'ONE',
  topic: 'fixture',
};
beforeAll(async () => {
  await db.business.create({ data: { id: businessId } });
  await db.integrationAccount.create({
    data: { id: accountId, businessId, channel: 'test', sellerRef: accountId },
  });
});
afterAll(async () => {
  try {
    await db.$transaction([
      db.incomingEvent.deleteMany({ where: { accountId } }),
      db.saleOrder.deleteMany({ where: { accountId } }),
      db.idempotencyRecord.deleteMany({ where: { accountId } }),
      db.integrationAccount.deleteMany({ where: { id: accountId } }),
      db.business.deleteMany({ where: { id: businessId } }),
    ]);
  } finally {
    await db.$disconnect();
  }
});
describe('Fundamentos PostgreSQL', () => {
  it('serializa dos pedidos simultáneos con la misma referencia', async () => {
    const results = await Promise.allSettled([
      db.saleOrder.create({ data: order }),
      db.saleOrder.create({ data: order }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected')?.reason.code).toBe(
      'P2002',
    );
    expect(
      (
        await db.saleOrder.findFirstOrThrow({ where: { accountId } })
      ).total.toFixed(2),
    ).toBe('10.05');
  });
  it('deduplica avisos con clave y conserva cambios distintos del mismo pedido', async () => {
    const results = await Promise.allSettled([
      db.incomingEvent.create({ data: event }),
      db.incomingEvent.create({ data: event }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected')?.reason.code).toBe(
      'P2002',
    );
    await db.incomingEvent.create({ data: { ...event, eventKey: 'B' } });
    await db.incomingEvent.createMany({
      data: [
        { ...event, eventKey: null },
        { ...event, eventKey: null },
      ],
    });
    expect(await db.incomingEvent.count({ where: { accountId } })).toBe(4);
  });
  it('rechaza la cuenta inexistente', async () => {
    await expect(
      db.saleOrder.create({ data: { ...order, accountId: randomUUID() } }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });
  it('reserva una sola clave por finalidad', async () => {
    const data = { accountId, purpose: 'fixture', operationKey: 'ONE' };
    await db.idempotencyRecord.create({ data });
    await expect(db.idempotencyRecord.create({ data })).rejects.toMatchObject({
      code: 'P2002',
    });
  });
  it('rechaza integración real y ambiente productivo', () => {
    expect(() => readConfig({ ...process.env, ML_MODE: 'real' })).toThrow();
    expect(() =>
      readConfig({ ...process.env, APP_ENV: 'production' }),
    ).toThrow();
  });
});
