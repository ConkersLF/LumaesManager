import { openDatabase } from './index';
async function seed() {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (
    url.hostname !== 'postgres' ||
    url.pathname !== '/lumaes' ||
    !['development', 'testing'].includes(process.env.APP_ENV ?? '')
  )
    throw Error('Destino de semilla inválido');
  const db = openDatabase(url.href);
  try {
    await db.$transaction(async (tx) => {
      const id = '00000000-0000-4000-8000-000000000001';
      await tx.business.upsert({ where: { id }, create: { id }, update: {} });
      const account = await tx.integrationAccount.upsert({
        where: { channel_sellerRef: { channel: 'fixture', sellerRef: 'DEMO' } },
        create: { businessId: id, channel: 'fixture', sellerRef: 'DEMO' },
        update: {},
      });
      const product = await tx.product.upsert({
        where: { businessId_sku: { businessId: id, sku: 'TEST-BAMBU' } },
        create: {
          businessId: id,
          sku: 'TEST-BAMBU',
          name: 'Lapicero de prueba',
        },
        update: {},
      });
      const listing = await tx.listing.upsert({
        where: {
          accountId_externalRef: {
            accountId: account.id,
            externalRef: 'DEMO-L1',
          },
        },
        create: {
          businessId: id,
          accountId: account.id,
          externalRef: 'DEMO-L1',
          productId: product.id,
          personalized: true,
        },
        update: {},
      });
      const order = await tx.saleOrder.upsert({
        where: {
          accountId_externalRef: {
            accountId: account.id,
            externalRef: 'DEMO-O1',
          },
        },
        create: {
          accountId: account.id,
          externalRef: 'DEMO-O1',
          commercialStatus: 'simulated',
          total: '39.90',
          soldAt: new Date('2026-01-01T12:00:00Z'),
        },
        update: {},
      });
      await tx.orderLine.upsert({
        where: { orderId_lineRef: { orderId: order.id, lineRef: '1' } },
        create: {
          accountId: account.id,
          orderId: order.id,
          listingId: listing.id,
          lineRef: '1',
          quantity: 1,
          unitPrice: '39.90',
        },
        update: {},
      });
    });
  } finally {
    await db.$disconnect();
  }
}
void seed().catch(() => {
  console.error('Error al sembrar datos ficticios');
  process.exitCode = 1;
});
