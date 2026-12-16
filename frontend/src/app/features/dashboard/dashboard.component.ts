import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { finalize } from 'rxjs';
import { ReportService } from '../../core/services/report.service';
import { Notifier } from '../../shared/notifications/notifier.service';
import { DashboardFacade } from './dashboard.facade';
import {
  Activity,
  ChartModel,
  ChartPoint,
  EMPTY_CHART,
  Kpi,
  PeriodKey,
  StockAlert,
  TopProduct,
  buildActivity,
  buildAlerts,
  buildChart,
  buildKpis,
  buildTopProducts,
  calculatePeriodData,
  dh,
} from './dashboard.mappers';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, ToastModule],
  providers: [MessageService, Notifier, DashboardFacade],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent implements OnInit {
  private readonly reportService = inject(ReportService);
  private readonly messageService = inject(MessageService);
  private readonly facade = inject(DashboardFacade);

  isExportingRegister = false;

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

  readonly period = signal<PeriodKey>('30d');
  readonly hover = signal<number | null>(null);

  // Derived view-models — computed from signals, no imperative rebuild()
  readonly alerts = computed<StockAlert[]>(() =>
    buildAlerts(this.facade.products()),
  );

  readonly topProducts = computed<TopProduct[]>(() =>
    buildTopProducts(this.facade.sales(), this.facade.products()),
  );

  readonly activity = computed<Activity[]>(() =>
    buildActivity(this.facade.sales(), this.facade.purchases()),
  );

  private readonly periodData = computed(() =>
    calculatePeriodData(
      this.facade.sales(),
      this.facade.purchases(),
      this.period(),
    ),
  );

  readonly kpis = computed<Kpi[]>(() =>
    buildKpis(this.periodData(), this.facade.products(), this.alerts()),
  );

  readonly chart = computed<ChartModel>(() => buildChart(this.periodData()));

  readonly totals = computed(() => {
    const d = this.periodData();
    return {
      sales: dh(d.sales.reduce((t, v) => t + v, 0)),
      purchases: dh(d.purchases.reduce((t, v) => t + v, 0)),
    };
  });

  readonly hoverPoint = computed<ChartPoint | null>(() => {
    const h = this.hover();
    return h === null
      ? null
      : ((this.chart() ?? EMPTY_CHART).points[h] ?? null);
  });

  readonly tooltipLeft = computed<number>(() => {
    const p = this.hoverPoint();
    if (!p) return 0;
    const w = this.chart().w || 640;
    return Math.min(86, Math.max(14, (p.x / w) * 100));
  });

  ngOnInit(): void {
    this.facade.load().subscribe({
      error: () =>
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Impossible de charger les données du tableau de bord.',
        }),
    });
  }

  setPeriod(key: PeriodKey): void {
    if (key === this.period()) return;
    this.period.set(key);
    this.hover.set(null);
  }

  setHover(index: number | null): void {
    this.hover.set(index);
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

  dh(value: number): string {
    return dh(value);
  }

  private capitalize(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
}
