import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { finalize, forkJoin } from 'rxjs';
import { ReportService } from '../../core/services/report.service';
import { SaleService, SaleResponse } from '../../core/services/sale.service';
import {
  PurchaseService,
  PurchaseResponse,
} from '../../core/services/purchase.service';
import { ProductService, Product } from '../../core/services/product.service';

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
  prev === 0 ? (cur > 0 ? 100 : 0) : ((cur - prev) / prev) * 100;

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
  private saleService = inject(SaleService);
  private purchaseService = inject(PurchaseService);
  private productService = inject(ProductService);
  private messageService = inject(MessageService);

  isExportingRegister = false;
  loading = true;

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

  // Raw data
  private allSales: SaleResponse[] = [];
  private allPurchases: PurchaseResponse[] = [];
  private allProducts: Product[] = [];

  // Computed view models
  kpis: Kpi[] = [];
  chart!: ChartModel;
  totals = { sales: '', purchases: '' };
  topProducts: TopProduct[] = [];
  alerts: StockAlert[] = [];
  activity: Activity[] = [];

  ngOnInit(): void {
    this.loadData();
  }

  loadData() {
    this.loading = true;
    forkJoin({
      sales: this.saleService.getSales(),
      purchases: this.purchaseService.getPurchases(),
      products: this.productService.getProducts(),
    })
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: (data) => {
          this.allSales = data.sales;
          this.allPurchases = data.purchases;
          this.allProducts = data.products;
          this.rebuild();
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Erreur',
            detail: 'Impossible de charger les données du tableau de bord.',
          });
        },
      });
  }

  setPeriod(key: PeriodKey): void {
    if (key === this.period) return;
    this.period = key;
    this.hover = null;
    this.rebuild();
  }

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
    const periodData = this.calculatePeriodData();
    const s = sum(periodData.sales);
    const p = sum(periodData.purchases);

    this.totals = { sales: this.dh(s), purchases: this.dh(p) };

    const ds = pct(s, periodData.prevSales);
    const dp = pct(p, periodData.prevPurchases);

    this.kpis = [
      {
        label: "Chiffre d'affaires",
        value: this.dh(s),
        icon: 'pi-chart-line',
        tone: 'green',
        delta: this.fmtPct(ds),
        deltaClass: ds >= 0 ? 'good' : 'bad',
        deltaUp: ds >= 0,
        hint: periodData.compare,
        spark: this.spark(periodData.sales),
      },
      {
        label: 'Achats',
        value: this.dh(p),
        icon: 'pi-shopping-bag',
        tone: 'orange',
        delta: this.fmtPct(dp),
        deltaClass: 'neutral',
        deltaUp: dp >= 0,
        hint: periodData.compare,
        spark: this.spark(periodData.purchases),
      },
      {
        label: 'Produits en stock',
        value: String(this.allProducts.length),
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

    this.chart = this.buildChart(periodData);
    this.buildAlertsAndProducts();
    this.buildActivity();
  }

  private calculatePeriodData(): PeriodData {
    const today = new Date();
    const startDate = new Date();

    if (this.period === '7d') startDate.setDate(today.getDate() - 7);
    else if (this.period === '30d') startDate.setDate(today.getDate() - 30);
    else startDate.setMonth(today.getMonth() - 12);

    // Group by date label
    const labels: string[] = [];
    const salesMap = new Map<string, number>();
    const purchasesMap = new Map<string, number>();

    const fmt = new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'short',
    });

    // Initialize empty days/months for the chart so it doesn't look broken on empty days
    if (this.period === '12m') {
      for (let i = 11; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const label = new Intl.DateTimeFormat('fr-FR', {
          month: 'short',
        }).format(d);
        labels.push(label);
        salesMap.set(label, 0);
        purchasesMap.set(label, 0);
      }
    } else {
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const label = fmt.format(d);
        labels.push(label);
        salesMap.set(label, 0);
        purchasesMap.set(label, 0);
      }
    }

    let prevSales = 0;
    let prevPurchases = 0;

    // Helper to add to map safely
    const addToMap = (
      map: Map<string, number>,
      label: string,
      amount: number,
      isPrev: boolean,
    ) => {
      if (isPrev) return;
      if (map.has(label)) map.set(label, map.get(label)! + amount);
    };

    // Fill Sales
    this.allSales.forEach((s) => {
      const d = new Date(s.saleDate);
      if (d < startDate) {
        prevSales += s.totalAmount;
        return;
      }
      const label =
        this.period === '12m'
          ? new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(d)
          : fmt.format(d);
      addToMap(salesMap, label, s.totalAmount, false);
    });

    // Fill Purchases
    this.allPurchases.forEach((p) => {
      const d = new Date(p.purchaseDate);
      if (d < startDate) {
        prevPurchases += p.totalAmount;
        return;
      }
      const label =
        this.period === '12m'
          ? new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(d)
          : fmt.format(d);
      addToMap(purchasesMap, label, p.totalAmount, false);
    });

    const compare =
      this.period === '7d'
        ? 'vs 7 jours précédents'
        : this.period === '30d'
          ? 'vs 30 jours précédents'
          : 'vs 12 mois précédents';

    return {
      labels,
      sales: Array.from(salesMap.values()),
      purchases: Array.from(purchasesMap.values()),
      prevSales,
      prevPurchases,
      compare,
    };
  }

  private buildAlertsAndProducts() {
    // 1. Low Stock Alerts (stock <= 10)
    this.alerts = this.allProducts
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
      .slice(0, 4); // show top 4

    // 2. Top Products (based on all sales)
    const productRevenues = new Map<
      string,
      { category: string; revenue: number }
    >();
    this.allSales.forEach((sale) => {
      sale.items.forEach((item) => {
        const current = productRevenues.get(item.productName) || {
          category: 'Inconnue',
          revenue: 0,
        };
        productRevenues.set(item.productName, {
          category: current.category,
          revenue: current.revenue + item.price * item.quantity,
        });
      });
    });

    const sortedTop = Array.from(productRevenues.entries())
      .sort((a, b) => b[1].revenue - a[1].revenue)
      .slice(0, 5);

    const maxRevenue = sortedTop.length > 0 ? sortedTop[0][1].revenue : 1;

    this.topProducts = sortedTop.map(([name, data]) => ({
      name,
      category: data.category,
      revenue: data.revenue,
      share: Math.round((data.revenue / maxRevenue) * 100),
    }));
  }

  private buildActivity() {
    const acts: Activity[] = [];

    this.allSales.slice(0, 3).forEach((s) => {
      acts.push({
        type: 'sale',
        title: `Vente à ${s.customer.name}`,
        detail: `${s.items.length} article(s)`,
        amount: s.totalAmount,
        when: new Date(s.saleDate).toLocaleDateString('fr-FR'),
      });
    });

    this.allPurchases.slice(0, 3).forEach((p) => {
      acts.push({
        type: 'purchase',
        title: `Achat chez ${p.provider.name}`,
        detail: `${p.items.length} article(s)`,
        amount: p.totalAmount,
        when: new Date(p.purchaseDate).toLocaleDateString('fr-FR'),
      });
    });

    // Sort by date descending
    this.activity = acts
      .sort((a, b) => new Date(b.when).getTime() - new Date(a.when).getTime())
      .slice(0, 5);
  }

  private buildChart(d: PeriodData): ChartModel {
    const w = 640,
      h = 260,
      left = 48,
      right = 16,
      top = 16,
      bottom = 30;
    const n = d.labels.length;
    const max = this.niceMax(Math.max(...d.sales, ...d.purchases, 1));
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

  private capitalize(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
}
