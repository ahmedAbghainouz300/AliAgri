import { SaleResponse } from '../../core/services/sale.service';
import { PurchaseResponse } from '../../core/services/purchase.service';
import { Product } from '../../core/services/product.service';

export type PeriodKey = '7d' | '30d' | '12m';
export type Tone = 'green' | 'blue' | 'orange' | 'red';

export interface PeriodData {
  labels: string[];
  sales: number[];
  purchases: number[];
  prevSales: number;
  prevPurchases: number;
  compare: string;
}

export interface Kpi {
  label: string;
  value: string;
  icon: string;
  tone: Tone;
  delta: string | null;
  deltaClass: 'good' | 'bad' | 'neutral';
  deltaUp: boolean;
  hint: string;
  spark: string | null;
}

export interface ChartPoint {
  x: number;
  ySales: number;
  yPurchases: number;
  label: string;
  sales: number;
  purchases: number;
}

export interface ChartModel {
  w: number;
  h: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  colW: number;
  grid: { y: number; label: string }[];
  xLabels: { x: number; label: string }[];
  salesLine: string;
  salesArea: string;
  purchasesLine: string;
  points: ChartPoint[];
}

export interface TopProduct {
  name: string;
  category: string;
  revenue: number;
  share: number;
}

export interface StockAlert {
  name: string;
  category: string;
  stock: number;
  threshold: number;
  unit: string;
  level: number;
  critical: boolean;
}

export interface Activity {
  type: 'sale' | 'purchase';
  title: string;
  detail: string;
  amount: number;
  when: string;
}

export const EMPTY_CHART: ChartModel = {
  w: 640,
  h: 260,
  left: 48,
  right: 16,
  top: 16,
  bottom: 30,
  colW: 0,
  grid: [],
  xLabels: [],
  salesLine: '',
  salesArea: '',
  purchasesLine: '',
  points: [],
};

const sum = (a: number[]) => a.reduce((t, v) => t + v, 0);
const pct = (cur: number, prev: number) =>
  prev === 0 ? (cur > 0 ? 100 : 0) : ((cur - prev) / prev) * 100;

/* ---------- helpers ---------- */

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function niceMax(v: number): number {
  const unit = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1)))) / 2;
  return Math.ceil(v / unit) * unit;
}

function compact(v: number): string {
  if (v >= 1000) {
    const k = v / 1000;
    return (
      (Number.isInteger(k) ? String(k) : k.toFixed(1).replace('.', ',')) + ' k'
    );
  }
  return String(Math.round(v));
}

function fmtPct(v: number): string {
  return `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1).replace('.', ',')} %`;
}

export function dh(value: number): string {
  return (
    new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(
      Math.round(value),
    ) + ' DH'
  );
}

function smooth(pts: { x: number; y: number }[], base: number): string {
  if (pts.length < 2) return '';
  const cl = (v: number) => Math.min(base, v);
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = cl(p1.y + (p2.y - p0.y) / 6);
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = cl(p2.y - (p3.y - p1.y) / 6);
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`;
  }
  return d;
}

function spark(values: number[]): string {
  const w = 96,
    h = 32;
  const max = Math.max(...values, 1);
  const min = Math.min(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => ({
    x: values.length > 1 ? (i * w) / (values.length - 1) : 0,
    y: h - 3 - ((v - min) / range) * (h - 6),
  }));
  return smooth(pts, h);
}

/* ---------- period buckets + sums ---------- */

export function calculatePeriodData(
  sales: readonly SaleResponse[],
  purchases: readonly PurchaseResponse[],
  period: PeriodKey,
): PeriodData {
  const today = new Date();
  const startDate = new Date();

  if (period === '7d') startDate.setDate(today.getDate() - 6);
  else if (period === '30d') startDate.setDate(today.getDate() - 29);
  else startDate.setMonth(today.getMonth() - 11);

  const fmtDay = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
  });
  const buckets: { label: string; key: string; date: Date }[] = [];

  if (period === '12m') {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(today);
      d.setMonth(today.getMonth() - i);
      buckets.push({
        label: new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(d),
        key: `${d.getFullYear()}-${d.getMonth()}`,
        date: d,
      });
    }
  } else if (period === '30d') {
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i * 5);
      buckets.push({ label: fmtDay.format(d), key: dateKey(d), date: d });
    }
  } else {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      buckets.push({ label: fmtDay.format(d), key: dateKey(d), date: d });
    }
  }

  const salesMap = new Map<string, number>();
  const purchasesMap = new Map<string, number>();
  buckets.forEach((b) => {
    salesMap.set(b.key, 0);
    purchasesMap.set(b.key, 0);
  });

  let prevSales = 0;
  let prevPurchases = 0;

  const bucketFor = (date: Date): string | null => {
    if (date < startDate) return null;
    if (period === '12m') return `${date.getFullYear()}-${date.getMonth()}`;
    if (period === '30d') {
      let bestKey = buckets[0].key;
      let bestDiff = Infinity;
      for (const b of buckets) {
        const diff = Math.abs(date.getTime() - b.date.getTime());
        if (diff < bestDiff) {
          bestDiff = diff;
          bestKey = b.key;
        }
      }
      return bestKey;
    }
    return dateKey(date);
  };

  sales.forEach((s) => {
    const d = new Date(s.saleDate);
    const key = bucketFor(d);
    if (key === null) {
      prevSales += s.totalAmount;
      return;
    }
    if (salesMap.has(key))
      salesMap.set(key, salesMap.get(key)! + s.totalAmount);
  });

  purchases.forEach((p) => {
    const d = new Date(p.purchaseDate);
    const key = bucketFor(d);
    if (key === null) {
      prevPurchases += p.totalAmount;
      return;
    }
    if (purchasesMap.has(key))
      purchasesMap.set(key, purchasesMap.get(key)! + p.totalAmount);
  });

  const compare =
    period === '7d'
      ? 'vs 7 jours précédents'
      : period === '30d'
        ? 'vs 30 jours précédents'
        : 'vs 12 mois précédents';

  return {
    labels: buckets.map((b) => b.label),
    sales: buckets.map((b) => salesMap.get(b.key) ?? 0),
    purchases: buckets.map((b) => purchasesMap.get(b.key) ?? 0),
    prevSales,
    prevPurchases,
    compare,
  };
}

/* ---------- KPIs ---------- */

export function buildKpis(
  d: PeriodData,
  products: readonly Product[],
  alerts: readonly StockAlert[],
): Kpi[] {
  const s = sum(d.sales);
  const p = sum(d.purchases);
  const ds = pct(s, d.prevSales);
  const dp = pct(p, d.prevPurchases);

  return [
    {
      label: "Chiffre d'affaires",
      value: dh(s),
      icon: 'pi-chart-line',
      tone: 'green',
      delta: fmtPct(ds),
      deltaClass: ds >= 0 ? 'good' : 'bad',
      deltaUp: ds >= 0,
      hint: d.compare,
      spark: spark(d.sales),
    },
    {
      label: 'Achats',
      value: dh(p),
      icon: 'pi-shopping-bag',
      tone: 'orange',
      delta: fmtPct(dp),
      deltaClass: 'neutral',
      deltaUp: dp >= 0,
      hint: d.compare,
      spark: spark(d.purchases),
    },
    {
      label: 'Produits en stock',
      value: String(products.length),
      icon: 'pi-box',
      tone: 'blue',
      delta: null,
      deltaClass: 'neutral',
      deltaUp: true,
      hint: 'Total de produits enregistrés',
      spark: null,
    },
    {
      label: 'Alertes de stock',
      value: String(alerts.length),
      icon: 'pi-exclamation-circle',
      tone: 'red',
      delta: null,
      deltaClass: 'neutral',
      deltaUp: true,
      hint: 'Produits sous le seuil minimum',
      spark: null,
    },
  ];
}

/* ---------- alerts + top products ---------- */

export function buildAlerts(products: readonly Product[]): StockAlert[] {
  return products
    .filter((p) => p.stockQuantity <= 10)
    .map((p) => {
      const level = Math.min(100, Math.round((p.stockQuantity / 10) * 100));
      return {
        name: p.name,
        category: p.categoryName || 'Inconnue',
        stock: p.stockQuantity,
        threshold: 10,
        unit: p.unitName || '',
        level,
        critical: level <= 25,
      };
    })
    .slice(0, 4);
}

export function buildTopProducts(
  sales: readonly SaleResponse[],
  products: readonly Product[],
): TopProduct[] {
  const productByName = new Map<string, Product>();
  products.forEach((p) => productByName.set(p.name, p));

  const revenues = new Map<string, number>();
  sales.forEach((sale) => {
    sale.items.forEach((item) => {
      revenues.set(
        item.productName,
        (revenues.get(item.productName) ?? 0) + item.price * item.quantity,
      );
    });
  });

  const sorted = Array.from(revenues.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const maxRevenue = sorted.length > 0 ? sorted[0][1] : 1;
  return sorted.map(([name, revenue]) => ({
    name,
    category: productByName.get(name)?.categoryName || 'Inconnue',
    revenue,
    share: Math.round((revenue / maxRevenue) * 100),
  }));
}

/* ---------- activity ---------- */

export function buildActivity(
  sales: readonly SaleResponse[],
  purchases: readonly PurchaseResponse[],
): Activity[] {
  const acts: Activity[] = [];

  sales.slice(0, 3).forEach((s) => {
    acts.push({
      type: 'sale',
      title: `Vente à ${s.customer.name}`,
      detail: `${s.items.length} article(s)`,
      amount: s.totalAmount,
      when: new Date(s.saleDate).toLocaleDateString('fr-FR'),
    });
  });

  purchases.slice(0, 3).forEach((p) => {
    acts.push({
      type: 'purchase',
      title: `Achat chez ${p.provider.name}`,
      detail: `${p.items.length} article(s)`,
      amount: p.totalAmount,
      when: new Date(p.purchaseDate).toLocaleDateString('fr-FR'),
    });
  });

  return acts
    .sort((a, b) => new Date(b.when).getTime() - new Date(a.when).getTime())
    .slice(0, 5);
}

/* ---------- chart ---------- */

export function buildChart(d: PeriodData): ChartModel {
  const w = 640,
    h = 260,
    left = 48,
    right = 16,
    top = 16,
    bottom = 30;
  const n = d.labels.length;
  const max = niceMax(Math.max(...d.sales, ...d.purchases, 1));
  const base = h - bottom;
  const step = n > 1 ? (w - left - right) / (n - 1) : 0;

  const x = (i: number) => left + i * step;
  const y = (v: number) => top + (base - top) * (1 - v / max);

  const points: ChartPoint[] = d.labels.map((label, i) => ({
    x: x(i),
    ySales: y(d.sales[i]),
    yPurchases: y(d.purchases[i]),
    label,
    sales: d.sales[i],
    purchases: d.purchases[i],
  }));

  const salesPts = points.map((p) => ({ x: p.x, y: p.ySales }));
  const purchPts = points.map((p) => ({ x: p.x, y: p.yPurchases }));
  const salesLine = smooth(salesPts, base);

  return {
    w,
    h,
    left,
    right,
    top,
    bottom,
    colW: step || w,
    grid: [0, 1, 2, 3, 4].map((i) => ({
      y: y((max * i) / 4),
      label: compact((max * i) / 4),
    })),
    xLabels: points.map((p) => ({ x: p.x, label: p.label })),
    salesLine,
    salesArea: `${salesLine} L${points[n - 1].x},${base} L${points[0].x},${base} Z`,
    purchasesLine: smooth(purchPts, base),
    points,
  };
}
