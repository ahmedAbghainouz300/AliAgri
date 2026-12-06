import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { finalize } from 'rxjs';
import { ReportService } from '../../core/services/report.service';

type PeriodKey = '7d' | '30d' | '12m';
type Tone = 'green' | 'blue' | 'orange' | 'red';

interface PeriodData {
  labels: string[];
  sales: number[];
  purchases: number[];
  prevSales: number;
  prevPurchases: number;
  compare: string;
}

interface Kpi {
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

interface ChartPoint {
  x: number;
  ySales: number;
  yPurchases: number;
  label: string;
  sales: number;
  purchases: number;
}

interface ChartModel {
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

interface TopProduct {
  name: string;
  category: string;
  revenue: number;
  share: number;
}

interface StockAlert {
  name: string;
  category: string;
  stock: number;
  threshold: number;
  unit: string;
  level: number;
  critical: boolean;
}

interface Activity {
  type: 'sale' | 'purchase';
  title: string;
  detail: string;
  amount: number;
  when: string;
}

const sum = (a: number[]) => a.reduce((t, v) => t + v, 0);
const pct = (cur: number, prev: number) =>
  prev === 0 ? 0 : ((cur - prev) / prev) * 100;

/* ------------------------------------------------------------------
   MOCK DATA — replace with your SaleService / PurchaseService /
   ProductService calls when the dashboard endpoints are ready.
------------------------------------------------------------------ */
const PERIODS: Record<PeriodKey, PeriodData> = {
  '7d': {
    labels: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
    sales: [3200, 4100, 2800, 5200, 4600, 6100, 2000],
    purchases: [1800, 0, 3500, 900, 2200, 0, 1200],
    prevSales: 24900,
    prevPurchases: 10400,
    compare: 'vs 7 jours précédents',
  },
  '30d': {
    labels: ['1 nov.', '6 nov.', '11 nov.', '16 nov.', '21 nov.', '26 nov.'],
    sales: [14200, 18900, 16400, 21800, 19300, 24600],
    purchases: [9000, 12400, 7800, 15200, 10100, 13900],
    prevSales: 104000,
    prevPurchases: 61000,
    compare: 'vs 30 jours précédents',
  },
  '12m': {
    labels: [
      'déc.',
      'janv.',
      'févr.',
      'mars',
      'avr.',
      'mai',
      'juin',
      'juil.',
      'août',
      'sept.',
      'oct.',
      'nov.',
    ],
    sales: [
      62000, 48000, 51000, 57000, 72000, 88000, 95000, 91000, 84000, 98000,
      104000, 115200,
    ],
    purchases: [
      41000, 30000, 35000, 39000, 52000, 61000, 70000, 66000, 58000, 69000,
      74000, 68400,
    ],
    prevSales: 812000,
    prevPurchases: 590000,
    compare: 'vs 12 mois précédents',
  },
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, ToastModule],
  providers: [MessageService],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent implements OnInit {
  private reportService = inject(ReportService);
  private messageService = inject(MessageService);

  isExportingRegister = false;

  /** Adjust to your real route paths. */
  readonly routes = {
    newSale: '/sales',
    newPurchase: '/purchases',
    products: '/products',
  };

  readonly userName = 'Hassan';
  readonly today = this.capitalize(
    new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date()),
  );

  readonly periods: { key: PeriodKey; label: string }[] = [
    { key: '7d', label: '7 jours' },
    { key: '30d', label: '30 jours' },
    { key: '12m', label: '12 mois' },
  ];

  period: PeriodKey = '7d';
  hover: number | null = null;

  kpis: Kpi[] = [];
  chart!: ChartModel;
  totals = { sales: '', purchases: '' };

  readonly topProducts: TopProduct[] = this.buildTopProducts([
    { name: 'Herbicide Max', category: 'Pesticide', revenue: 8400 },
    { name: 'Engrais NPK', category: 'Fertilisant', revenue: 6100 },
    { name: 'Pesticide Alpha', category: 'Pesticide', revenue: 4900 },
    { name: 'Fongicide Z', category: 'Pesticide', revenue: 3300 },
    { name: 'Pulvérisateur Pro', category: 'Outil', revenue: 2400 },
  ]);

  readonly alerts: StockAlert[] = [
    this.alert('Herbicide Max', 'Pesticide', 4, 20, 'L'),
    this.alert('Engrais NPK', 'Fertilisant', 12, 50, 'kg'),
    this.alert('Pulvérisateur Pro', 'Outil', 1, 5, 'unité'),
  ];

  readonly activity: Activity[] = [
    {
      type: 'sale',
      title: 'Vente à Client 19',
      detail: 'Herbicide Max, 8 L',
      amount: 1240,
      when: 'Il y a 2 h',
    },
    {
      type: 'purchase',
      title: 'Achat chez Irrigation Plus',
      detail: 'Fertilisant Bio, 38 kg',
      amount: 3100,
      when: 'Hier',
    },
    {
      type: 'sale',
      title: 'Vente à Client 13',
      detail: 'Pompe à Dos, 3 unités',
      amount: 2150,
      when: 'Hier',
    },
    {
      type: 'sale',
      title: 'Vente à Client 07',
      detail: 'Engrais Azoté, 5 kg',
      amount: 640,
      when: 'Il y a 2 j',
    },
    {
      type: 'purchase',
      title: 'Achat chez FertiMaroc',
      detail: 'Engrais Liquide, 44 L',
      amount: 1880,
      when: 'Il y a 3 j',
    },
  ];

  ngOnInit(): void {
    this.rebuild();
  }

  setPeriod(key: PeriodKey): void {
    if (key === this.period) return;
    this.period = key;
    this.hover = null;
    this.rebuild();
  }

  /** Downloads the ONSSA register PDF generated by the backend. */
  exportRegister(): void {
    this.isExportingRegister = true;
    this.reportService
      .downloadPdf({})
      .pipe(finalize(() => (this.isExportingRegister = false)))
      .subscribe({
        next: (blob) => {
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `registre_${this.formatLocalDate(new Date())}.pdf`;
          document.body.appendChild(link);
          link.click();
          window.URL.revokeObjectURL(url);
          document.body.removeChild(link);
          this.messageService.add({
            severity: 'success',
            summary: 'Succès',
            detail: 'Registre PDF téléchargé.',
          });
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Erreur',
            detail: 'Impossible de télécharger le registre PDF.',
          });
        },
      });
  }

  private formatLocalDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  get hoverPoint(): ChartPoint | null {
    return this.hover === null ? null : this.chart.points[this.hover];
  }

  get tooltipLeft(): number {
    const p = this.hoverPoint;
    if (!p) return 0;
    return Math.min(86, Math.max(14, (p.x / this.chart.w) * 100));
  }

  dh(value: number): string {
    return (
      new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(
        Math.round(value),
      ) + ' DH'
    );
  }

  /* ---------------------------------------------------------------- */

  private rebuild(): void {
    const d = PERIODS[this.period];
    const s = sum(d.sales);
    const p = sum(d.purchases);

    this.totals = { sales: this.dh(s), purchases: this.dh(p) };

    const ds = pct(s, d.prevSales);
    const dp = pct(p, d.prevPurchases);

    this.kpis = [
      {
        label: "Chiffre d'affaires",
        value: this.dh(s),
        icon: 'pi-chart-line',
        tone: 'green',
        delta: this.fmtPct(ds),
        deltaClass: ds >= 0 ? 'good' : 'bad',
        deltaUp: ds >= 0,
        hint: d.compare,
        spark: this.spark(d.sales),
      },
      {
        label: 'Achats',
        value: this.dh(p),
        icon: 'pi-shopping-bag',
        tone: 'orange',
        delta: this.fmtPct(dp),
        deltaClass: 'neutral',
        deltaUp: dp >= 0,
        hint: d.compare,
        spark: this.spark(d.purchases),
      },
      {
        label: 'Produits en stock',
        value: '148',
        icon: 'pi-box',
        tone: 'blue',
        delta: null,
        deltaClass: 'neutral',
        deltaUp: true,
        hint: '5 nouveaux produits cette semaine',
        spark: null,
      },
      {
        label: 'Alertes de stock',
        value: String(this.alerts.length),
        icon: 'pi-exclamation-circle',
        tone: 'red',
        delta: null,
        deltaClass: 'neutral',
        deltaUp: true,
        hint: 'Produits sous le seuil minimum',
        spark: null,
      },
    ];

    this.chart = this.buildChart(d);
  }

  private buildChart(d: PeriodData): ChartModel {
    const w = 640,
      h = 260,
      left = 48,
      right = 16,
      top = 16,
      bottom = 30;
    const n = d.labels.length;
    const max = this.niceMax(Math.max(...d.sales, ...d.purchases));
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
    const salesLine = this.smooth(salesPts, base);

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
        label: this.compact((max * i) / 4),
      })),
      xLabels: points.map((p) => ({ x: p.x, label: p.label })),
      salesLine,
      salesArea: `${salesLine} L${points[n - 1].x},${base} L${points[0].x},${base} Z`,
      purchasesLine: this.smooth(purchPts, base),
      points,
    };
  }

  /** Catmull-Rom spline converted to cubic Béziers, clamped above the baseline. */
  private smooth(pts: { x: number; y: number }[], base: number): string {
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

  private spark(values: number[]): string {
    const w = 96,
      h = 32;
    const max = Math.max(...values, 1);
    const min = Math.min(...values);
    const range = max - min || 1;
    const pts = values.map((v, i) => ({
      x: (i * w) / (values.length - 1),
      y: h - 3 - ((v - min) / range) * (h - 6),
    }));
    return this.smooth(pts, h);
  }

  private niceMax(v: number): number {
    const unit = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1)))) / 2;
    return Math.ceil(v / unit) * unit;
  }

  private compact(v: number): string {
    if (v >= 1000) {
      const k = v / 1000;
      return (
        (Number.isInteger(k) ? String(k) : k.toFixed(1).replace('.', ',')) +
        ' k'
      );
    }
    return String(Math.round(v));
  }

  private fmtPct(v: number): string {
    return `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1).replace('.', ',')} %`;
  }

  private buildTopProducts(
    items: { name: string; category: string; revenue: number }[],
  ): TopProduct[] {
    const max = Math.max(...items.map((i) => i.revenue));
    return items.map((i) => ({
      ...i,
      share: Math.round((i.revenue / max) * 100),
    }));
  }

  private alert(
    name: string,
    category: string,
    stock: number,
    threshold: number,
    unit: string,
  ): StockAlert {
    const level = Math.min(100, Math.round((stock / threshold) * 100));
    return {
      name,
      category,
      stock,
      threshold,
      unit,
      level,
      critical: level <= 25,
    };
  }

  private capitalize(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
}
