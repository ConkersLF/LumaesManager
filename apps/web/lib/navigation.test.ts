import { describe, expect, it } from 'vitest';
import { buildAppShellNavigation, isNavHrefActive } from './navigation';

describe('v15 AppShell navigation', () => {
  it('restringe a un único acceso en producción (!labEnabled)', () => {
    const nav = buildAppShellNavigation(false, false);
    expect(nav.allItems.map((i) => i.href)).toEqual(['/']);
    expect(nav.mobilePrimaryItems.map((i) => i.href)).toEqual(['/']);
    expect(nav.mobileOverflowItems).toEqual([]);
  });

  it('ubica Personalizaciones después de Pedidos en Operación y mantiene 5 ranuras en móvil (4 + Más)', () => {
    const nav = buildAppShellNavigation(true, true);
    const operation = nav.allItems.filter((i) => i.group === 'operation');
    expect(operation.map((i) => i.label)).toEqual([
      'Estado del sistema',
      'Pedidos pendientes',
      'Personalizaciones',
    ]);
    expect(operation.map((i) => i.href)).toEqual(['/', '/pedidos', '/personalizaciones']);

    expect(nav.mobilePrimaryItems.map((i) => i.shortLabel)).toEqual([
      'Inicio',
      'Pedidos',
      'Grabados',
      'Productos',
    ]);
    expect(nav.mobileOverflowItems.map((i) => i.href)).toEqual([
      '/integracion/mercadolibre',
      '/laboratorio',
    ]);
  });

  it('omite Integración en Más cuando mlIntegrationEnabled es false', () => {
    const nav = buildAppShellNavigation(true, false);
    expect(nav.mobileOverflowItems.map((i) => i.href)).toEqual(['/laboratorio']);
  });

  it('evalúa rutas activas con coincidencia de prefijo segura', () => {
    expect(isNavHrefActive('/personalizaciones', { href: '/personalizaciones', matchPrefix: true })).toBe(true);
    expect(isNavHrefActive('/pedidos/contrato/86010', { href: '/pedidos', matchPrefix: true })).toBe(true);
    expect(isNavHrefActive('/pedidos', { href: '/personalizaciones', matchPrefix: true })).toBe(false);
    expect(isNavHrefActive('/pedidos', { href: '/' })).toBe(false);
  });
});
