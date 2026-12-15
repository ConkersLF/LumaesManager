export type AppShellNavIcon =
  | 'home'
  | 'orders'
  | 'personalizations'
  | 'products'
  | 'integration'
  | 'lab';

export interface AppShellNavItem {
  href: string;
  label: string;
  shortLabel: string;
  group: 'operation' | 'administration' | 'system';
  icon: AppShellNavIcon;
  matchPrefix?: boolean;
}

export interface AppShellNavigation {
  allItems: AppShellNavItem[];
  mobilePrimaryItems: AppShellNavItem[];
  mobileOverflowItems: AppShellNavItem[];
}

export function isNavHrefActive(pathname: string, item: Pick<AppShellNavItem, 'href' | 'matchPrefix'>): boolean {
  if (item.matchPrefix) {
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }
  return pathname === item.href;
}

/**
 * Calcula los destinos visibles del shell de LUMAES según entorno e integración.
 * - Escritorio: Operación (`Inicio`, `Pedidos`, `Personalizaciones`), Administración (`Productos`), Sistema (`Integración ML`, `Laboratorio`).
 * - Móvil (`md:hidden`): máx. 4 accesos directos + cajón `Más` para Integración Mercado Libre y Laboratorio cuando `labEnabled` está activo.
 */
export function buildAppShellNavigation(
  labEnabled: boolean,
  mlIntegrationEnabled: boolean,
): AppShellNavigation {
  const homeItem: AppShellNavItem = {
    href: '/',
    label: 'Estado del sistema',
    shortLabel: 'Inicio',
    group: 'operation',
    icon: 'home',
  };

  if (!labEnabled) {
    return {
      allItems: [homeItem],
      mobilePrimaryItems: [homeItem],
      mobileOverflowItems: [],
    };
  }

  const ordersItem: AppShellNavItem = {
    href: '/pedidos',
    label: 'Pedidos pendientes',
    shortLabel: 'Pedidos',
    group: 'operation',
    icon: 'orders',
    matchPrefix: true,
  };

  const personalizationsItem: AppShellNavItem = {
    href: '/personalizaciones',
    label: 'Personalizaciones',
    shortLabel: 'Grabados',
    group: 'operation',
    icon: 'personalizations',
    matchPrefix: true,
  };

  const productsItem: AppShellNavItem = {
    href: '/productos',
    label: 'Productos y reglas',
    shortLabel: 'Productos',
    group: 'administration',
    icon: 'products',
    matchPrefix: true,
  };

  const integrationItems: AppShellNavItem[] = mlIntegrationEnabled
    ? [
        {
          href: '/integracion/mercadolibre',
          label: 'Integración Mercado Libre',
          shortLabel: 'Integración',
          group: 'system',
          icon: 'integration',
          matchPrefix: true,
        },
      ]
    : [];

  const labItem: AppShellNavItem = {
    href: '/laboratorio',
    label: 'Laboratorio',
    shortLabel: 'Lab',
    group: 'system',
    icon: 'lab',
    matchPrefix: true,
  };

  return {
    allItems: [
      homeItem,
      ordersItem,
      personalizationsItem,
      productsItem,
      ...integrationItems,
      labItem,
    ],
    mobilePrimaryItems: [homeItem, ordersItem, personalizationsItem, productsItem],
    mobileOverflowItems: [...integrationItems, labItem],
  };
}
