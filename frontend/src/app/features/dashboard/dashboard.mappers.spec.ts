import {
  calculatePeriodData,
  buildChart,
  EMPTY_CHART,
  PeriodData,
} from './dashboard.mappers';
import { SaleResponse } from '../../core/services/sale.service';
import { PurchaseResponse } from '../../core/services/purchase.service';

describe('dashboard.mappers', () => {
  const emptySale = (): SaleResponse => ({
    id: 1,
    saleDate: '2026-12-16',
    totalAmount: 100,
    customer: { id: 1, name: 'A', idCardNumber: 'C', address: 'X' },
    items: [],
  });

  const emptyPurchase = (): PurchaseResponse => ({
    id: 1,
    purchaseDate: '2026-12-16',
    totalAmount: 50,
    provider: { id: 1, name: 'P', phone: '06' },
    items: [],
  });

  it('7d produces 7 daily buckets', () => {
    const d = calculatePeriodData([], [], '7d');
    expect(d.labels.length).toBe(7);
    expect(d.sales.length).toBe(7);
    expect(d.purchases.length).toBe(7);
  });

  it('30d produces 6 buckets', () => {
    const d = calculatePeriodData([], [], '30d');
    expect(d.labels.length).toBe(6);
  });

  it('12m produces 12 monthly buckets', () => {
    const d = calculatePeriodData([], [], '12m');
    expect(d.labels.length).toBe(12);
  });

  it('sums sales into the current period bucket', () => {
    const today = new Date().toISOString().slice(0, 10);
    const sale: SaleResponse = {
      ...emptySale(),
      saleDate: today,
      totalAmount: 200,
    };
    const d = calculatePeriodData([sale], [], '7d');
    expect(d.sales.reduce((a, b) => a + b, 0)).toBe(200);
  });

  it('buildChart handles empty data without throwing', () => {
    const d: PeriodData = {
      labels: [],
      sales: [],
      purchases: [],
      prevSales: 0,
      prevPurchases: 0,
      compare: '',
    };
    const chart = buildChart(d);
    expect(chart).toBeDefined();
    expect(chart.w).toBeGreaterThan(0);
  });

  it('EMPTY_CHART has zero points and does not crash template reads', () => {
    expect(EMPTY_CHART.points.length).toBe(0);
    expect(EMPTY_CHART.w).toBe(640);
  });
});
