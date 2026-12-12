import { describe, expect, it } from 'vitest';
import {
  buildActiveFilterChips,
  countSecondaryActiveFilters,
  patchForRemovedChip,
  type OrdersFilterState,
} from './order-filters';

const DEFAULT_FILTERS: OrdersFilterState = {
  queue: 'all',
  dispatch: 'all',
  instructionStatus: '',
  q: '',
  paymentStatus: '',
  personalized: 'all',
};

describe('Chips y contadores de filtros activos en Pedidos', () => {
  it('no genera chips ni contador secundario para los filtros predeterminados', () => {
    expect(buildActiveFilterChips(DEFAULT_FILTERS)).toEqual([]);
    expect(countSecondaryActiveFilters(DEFAULT_FILTERS)).toBe(0);
  });

  it('deriva chips únicos para KPI, personalización, despacho, pago y búsqueda', () => {
    const state: OrdersFilterState = {
      queue: 'needs_review',
      dispatch: 'overdue',
      instructionStatus: '',
      q: '  SIM-1  ',
      paymentStatus: 'pending',
      personalized: 'true',
    };

    expect(buildActiveFilterChips(state)).toEqual([
      { key: 'queue', label: 'Por revisar' },
      { key: 'personalization', label: 'Con grabado' },
      { key: 'dispatch', label: 'Despacho: Vencidos' },
      { key: 'paymentStatus', label: 'Pago: Pendiente' },
      { key: 'q', label: 'Búsqueda: SIM-1' },
    ]);
    expect(countSecondaryActiveFilters(state)).toBe(1);
  });

  it('cuenta cola secundaria y pago sin duplicar chips para Ventas del día o Excepciones', () => {
    const todayWithPay: OrdersFilterState = {
      ...DEFAULT_FILTERS,
      queue: 'today',
      paymentStatus: 'confirmed',
    };
    expect(countSecondaryActiveFilters(todayWithPay)).toBe(2);
    expect(buildActiveFilterChips(todayWithPay)).toEqual([
      { key: 'queue', label: 'Ventas del día' },
      { key: 'paymentStatus', label: 'Pago: Confirmado' },
    ]);
  });

  it('restablece únicamente el criterio eliminado sin afectar los demás', () => {
    const state: OrdersFilterState = {
      queue: 'urgent',
      dispatch: 'near_deadline',
      instructionStatus: 'confirmed',
      q: 'Lapicero',
      paymentStatus: 'pending',
      personalized: 'all',
    };

    const withoutPay = { ...state, ...patchForRemovedChip('paymentStatus') };
    expect(withoutPay).toEqual({
      queue: 'urgent',
      dispatch: 'near_deadline',
      instructionStatus: 'confirmed',
      q: 'Lapicero',
      paymentStatus: '',
      personalized: 'all',
    });

    const withoutPersonalization = {
      ...withoutPay,
      ...patchForRemovedChip('personalization'),
    };
    expect(withoutPersonalization.instructionStatus).toBe('');
    expect(withoutPersonalization.personalized).toBe('all');
    expect(withoutPersonalization.queue).toBe('urgent');
    expect(withoutPersonalization.q).toBe('Lapicero');
  });
});
