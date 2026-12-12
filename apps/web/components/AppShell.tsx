'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  group: 'operation' | 'administration' | 'system';
  icon: 'home' | 'orders' | 'products' | 'integration' | 'lab';
  matchPrefix?: boolean;
}

function SidebarIcon({ icon }: { icon: NavItem['icon'] }) {
  const common = {
    className: 'h-[17px] w-[17px] shrink-0',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };
  if (icon === 'home') {
    return (
      <svg {...common}>
        <path d="m3 10 9-7 9 7v10H3Z" />
        <path d="M9 20v-7h6v7" />
      </svg>
    );
  }
  if (icon === 'orders') {
    return (
      <svg {...common}>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M8 9h8M8 13h8M8 17h5" />
      </svg>
    );
  }
  if (icon === 'products') {
    return (
      <svg {...common}>
        <path d="m12 3 8 9-8 9-8-9 8-9Z" />
        <path d="M12 8v8M8 12h8" />
      </svg>
    );
  }
  if (icon === 'integration') {
    return (
      <svg {...common}>
        <path d="M10 8 13 5a4 4 0 0 1 6 6l-3 3" />
        <path d="M14 16 11 19a4 4 0 0 1-6-6l3-3" />
        <path d="m8 16 8-8" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 15h10" />
    </svg>
  );
}

export function LumaesLogoMark({ compact = false }: { compact?: boolean }) {
  return (
    <svg
      viewBox="0 0 52 56"
      aria-hidden="true"
      className={compact ? 'h-7 w-7 shrink-0' : 'h-9 w-9 shrink-0'}
    >
      <path fill="#ff8000" d="M3 17 19 4 44 0 33 14 16 22Z" />
      <path fill="#06404a" d="M3 18 17 25 17 41 49 41 49 55 3 55Z" />
    </svg>
  );
}

function SignOut() {
  const [busy,setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    try {
      const response = await fetch('/api/auth/logout',{method:'POST',redirect:'error'});
      if (response.ok || response.status === 401) { window.location.replace('/login'); return; }
    } catch { /* Retain the session until revocation is confirmed. */ }
    setBusy(false);
    window.alert('No se pudo confirmar el cierre de sesión. Inténtalo de nuevo.');
  }
  return <button type="button" disabled={busy} onClick={logout}
    className="min-h-[38px] rounded-lg px-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]">
    {busy ? 'Cerrando…' : 'Cerrar sesión'}
  </button>;
}

export function AppShell({
  appEnv,
  labEnabled,
  mlIntegrationEnabled = false,
  variant = 'default',
  children,
}: {
  appEnv: string;
  labEnabled: boolean;
  mlIntegrationEnabled?: boolean;
  variant?: 'default' | 'orders' | 'dashboard' | 'products' | 'lab' | 'integration';
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<'auto' | 'light' | 'dark'>('auto');

  useEffect(() => {
    const saved = window.localStorage.getItem('lumaes-theme');
    if (saved === 'light' || saved === 'dark' || saved === 'auto') {
      setTheme(saved);
      document.documentElement.dataset.theme = saved;
    }
  }, []);

  function cycleTheme() {
    const next = theme === 'auto' ? 'dark' : theme === 'dark' ? 'light' : 'auto';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem('lumaes-theme', next);
  }

  const navItems: NavItem[] = [
    {
      href: '/',
      label: 'Estado del sistema',
      shortLabel: 'Salud',
      group: 'operation',
      icon: 'home',
    },
  ];
  if (labEnabled) {
    navItems.push(
      {
        href: '/pedidos',
        label: 'Pedidos pendientes',
        shortLabel: 'Pedidos',
        group: 'operation',
        icon: 'orders',
        matchPrefix: true,
      },
      {
        href: '/productos',
        label: 'Productos y reglas',
        shortLabel: 'Productos',
        group: 'administration',
        icon: 'products',
        matchPrefix: true,
      },
      ...(mlIntegrationEnabled
        ? [
            {
              href: '/integracion/mercadolibre',
              label: 'Integración Mercado Libre',
              shortLabel: 'Integración',
              group: 'system' as const,
              icon: 'integration' as const,
              matchPrefix: true,
            },
          ]
        : []),
      {
        href: '/laboratorio',
        label: 'Laboratorio',
        shortLabel: 'Lab',
        group: 'system',
        icon: 'lab',
        matchPrefix: true,
      },
    );
  }

  function isActive(item: NavItem): boolean {
    if (item.matchPrefix) {
      return pathname === item.href || pathname.startsWith(`${item.href}/`);
    }
    return pathname === item.href;
  }

  const themeLabel =
    theme === 'auto' ? 'Tema: sistema' : theme === 'dark' ? 'Tema: oscuro' : 'Tema: claro';

  if (
    variant === 'orders' ||
    variant === 'dashboard' ||
    variant === 'products' ||
    variant === 'lab' ||
    variant === 'integration'
  ) {
    const operationItems = navItems.filter((item) => item.group === 'operation');
    const adminItems = navItems.filter((item) => item.group === 'administration');
    const systemItems = navItems.filter((item) => item.group === 'system');

    return (
      <div className="orders-scope min-h-screen pb-[68px] md:pb-0">
        <a
          href="#contenido-principal"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--accent-ink)]"
        >
          Saltar al contenido principal
        </a>

        <div className="flex min-h-screen w-full flex-col md:flex-row">
          <aside
            aria-label="Navegación principal"
            className="hidden shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] md:flex md:w-[204px] md:flex-col md:justify-between md:px-3.5 md:py-5 xl:w-[230px] xl:px-4 xl:py-6"
          >
            <div>
              <div className="mb-6 flex items-center gap-2.5 px-2">
                <LumaesLogoMark />
                <div className="min-w-0">
                  <p className="text-[18px] font-bold leading-tight tracking-[0.06em] text-[var(--lumaes-petroleum)]">
                    LUMAES
                  </p>
                  <p className="text-[11px] font-medium tracking-[0.18em] text-[var(--text-secondary)]">
                    MANAGER
                  </p>
                </div>
              </div>

              <nav className="space-y-5">
                <div>
                  <p className="mb-2 px-2.5 text-[11px] font-semibold tracking-[0.08em] text-[var(--text-secondary)]">
                    OPERACIÓN
                  </p>
                  <div className="space-y-1">
                    {operationItems.map((item) => {
                      const active = isActive(item);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          aria-current={active ? 'page' : undefined}
                          className={`flex min-h-[42px] items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-[13px] leading-snug transition-colors xl:px-3 xl:text-sm ${
                            active
                              ? 'bg-[var(--accent)] font-semibold text-[var(--accent-ink)]'
                              : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <SidebarIcon icon={item.icon} />
                          <span className="break-words">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {adminItems.length > 0 ? (
                  <div>
                    <p className="mb-2 px-2.5 text-[11px] font-semibold tracking-[0.08em] text-[var(--text-secondary)]">
                      ADMINISTRACIÓN
                    </p>
                    <div className="space-y-1">
                      {adminItems.map((item) => {
                        const active = isActive(item);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            aria-current={active ? 'page' : undefined}
                            className={`flex min-h-[42px] items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-[13px] leading-snug transition-colors xl:px-3 xl:text-sm ${
                              active
                                ? 'bg-[var(--accent)] font-semibold text-[var(--accent-ink)]'
                                : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <SidebarIcon icon={item.icon} />
                            <span className="break-words">{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {systemItems.length > 0 ? (
                  <div>
                    <p className="mb-2 px-2.5 text-[11px] font-semibold tracking-[0.08em] text-[var(--text-secondary)]">
                      SISTEMA
                    </p>
                    <div className="space-y-1">
                      {systemItems.map((item) => {
                        const active = isActive(item);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            aria-current={active ? 'page' : undefined}
                            className={`flex min-h-[42px] items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-[13px] leading-snug transition-colors xl:px-3 xl:text-sm ${
                              active
                                ? 'bg-[var(--accent)] font-semibold text-[var(--accent-ink)]'
                                : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <SidebarIcon icon={item.icon} />
                            <span className="break-words">{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </nav>
            </div>

            <div className="mt-6 space-y-3 border-t border-[var(--border-subtle)] px-1 pt-4">
              <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                <SignOut />
                <p>Versión 0.1.0</p>
                {labEnabled ? <p>Simulación · {appEnv}</p> : null}
              </div>
              <button
                type="button"
                onClick={cycleTheme}
                className="min-h-[38px] w-full rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-left text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
              >
                {themeLabel}
              </button>
            </div>
          </aside>

          <header className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 md:hidden">
            <div className="flex items-center gap-2">
              <LumaesLogoMark compact />
              <div>
                <p className="text-sm font-bold leading-tight tracking-[0.06em] text-[var(--lumaes-petroleum)]">
                  LUMAES
                </p>
                <p className="text-[10px] tracking-[0.16em] text-[var(--text-secondary)]">
                  MANAGER
                </p>
              </div>
            </div>
            <SignOut />
            <button
              type="button"
              onClick={cycleTheme}
              className="min-h-[38px] rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium"
            >
              {themeLabel}
            </button>
          </header>

          <main
            id="contenido-principal"
            className="min-w-0 flex-1 px-3.5 py-3 sm:px-5 sm:py-5 lg:px-7 xl:px-8 xl:py-6"
          >
            {children}
          </main>
        </div>

        <nav
          aria-label="Navegación móvil"
          className="fixed inset-x-0 bottom-0 z-40 flex border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] md:hidden"
        >
          {navItems.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.icon === 'integration' ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 font-semibold sm:flex-row sm:gap-1.5 sm:text-xs ${
                  navItems.length >= 5 ? 'text-[10px]' : 'text-[11px]'
                } ${
                  active
                    ? 'border-t-2 border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <SidebarIcon icon={item.icon} />
                <span className="max-w-full truncate">{item.shortLabel}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <a
        href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--accent-ink)]"
      >
        Saltar al contenido principal
      </a>

      {labEnabled ? (
        <div
          role="status"
          className="border-b px-4 py-2 text-xs font-medium sm:px-6"
          style={{
            background: 'var(--sim-banner-bg)',
            borderColor: 'var(--sim-banner-border)',
            color: 'var(--sim-banner-ink)',
          }}
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span>
              Simulación · datos ficticios · ambiente{' '}
              <strong className="font-semibold">{appEnv}</strong> · zona{' '}
              <code className="font-mono">America/Mexico_City</code>
            </span>
            <span>Sin egreso a Mercado Libre ni cambios en producción</span>
          </div>
        </div>
      ) : null}

      <div className="mx-auto flex max-w-7xl flex-col md:flex-row">
        <aside
          aria-label="Navegación principal"
          className="hidden shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] md:flex md:w-60 md:flex-col md:justify-between md:p-5"
        >
          <div>
            <div className="mb-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                Lumaes
              </p>
              <p className="text-lg font-semibold">Manager</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Taller de grabado láser
              </p>
            </div>

            <nav className="space-y-1.5">
              {navItems.map((item) => {
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="mt-8 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={cycleTheme}
              className="w-full min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              {themeLabel}
            </button>
          </div>
        </aside>

        <header className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 md:hidden">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
              Lumaes Manager
            </span>
          </div>
          <button
            type="button"
            onClick={cycleTheme}
            className="min-h-[40px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium"
          >
            {themeLabel}
          </button>
        </header>

        <main id="contenido-principal" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] md:hidden"
      >
        {navItems.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[52px] min-w-0 flex-1 items-center justify-center px-1 text-[11px] font-semibold sm:px-2 sm:text-xs ${
                active
                  ? 'border-t-2 border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-ink)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <span className="max-w-full truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
