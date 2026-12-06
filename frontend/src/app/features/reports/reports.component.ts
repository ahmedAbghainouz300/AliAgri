import { Component, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { Subject, catchError, debounceTime, of, switchMap } from 'rxjs';
import { Observable } from 'rxjs/internal/Observable';
import {
  ReportService,
  ReportRow,
  ReportFilter,
} from '../../core/services/report.service';

type Preset = '7d' | '30d' | 'month';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DropdownModule,
    CalendarModule,
    ToastModule,
  ],
  providers: [MessageService],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.css',
})
export class ReportsComponent implements OnInit {
  private reportService = inject(ReportService);
  private messageService = inject(MessageService);

  rows: ReportRow[] = [];
  loading = true;
  isDownloading: 'pdf' | 'excel' | null = null;

  // --- Filters: a date range and one search box ---
  search = '';
  dateFrom: Date | null = null;
  dateTo: Date | null = null;

  /** Calendars cannot go past today (nothing can have happened yet). */
  readonly today = new Date();

  /** First / last transaction date, learned from the last unfiltered load. */
  earliestDate: Date | null = null;
  latestDate: Date | null = null;

  // --- Totals (computed once per load) ---
  totalSales = 0;
  totalPurchases = 0;

  // --- Pagination ---
  page = 1;
  pageSize = 25;
  readonly pageSizeOptions = [10, 25, 50, 100];
  pagedRows: ReportRow[] = [];
  totalPages = 1;
  pages: number[] = [];
  rangeStart = 0;
  rangeEnd = 0;

  /** Fires a request right away (dates, presets, clear). */
  private load$ = new Subject<void>();
  /** Fires while typing; waits for a pause, then triggers load$. */
  private typing$ = new Subject<void>();

  constructor() {
    this.typing$
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe(() => this.load$.next());

    // switchMap cancels the previous request if a newer one starts
    this.load$
      .pipe(
        switchMap(() => {
          this.loading = true;
          return this.reportService.getReportData(this.buildFilter()).pipe(
            catchError(() => {
              this.messageService.add({
                severity: 'error',
                summary: 'Erreur',
                detail: 'Impossible de charger les données du rapport.',
              });
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((data) => {
        this.loading = false;
        if (!data) {
          this.rows = [];
          this.totalSales = 0;
          this.totalPurchases = 0;
          this.refreshPagination();
          return;
        }
        this.rows = data;
        this.page = 1;
        this.totalSales = this.sum('VENTE');
        this.totalPurchases = this.sum('ACHAT');
        if (!this.hasFilters) this.updateDataBounds();
        this.refreshPagination();
      });
  }

  ngOnInit() {
    this.load$.next();
  }

  // =====================================================
  // Filters
  // =====================================================
  get hasFilters(): boolean {
    return !!this.search.trim() || !!this.dateFrom || !!this.dateTo;
  }

  /** Used in the empty state so it is obvious which dates are being filtered. */
  get rangeLabel(): string {
    const fmt = (d: Date) => d.toLocaleDateString('fr-FR');
    if (this.dateFrom && this.dateTo)
      return `entre le ${fmt(this.dateFrom)} et le ${fmt(this.dateTo)}`;
    if (this.dateFrom) return `à partir du ${fmt(this.dateFrom)}`;
    if (this.dateTo) return `jusqu'au ${fmt(this.dateTo)}`;
    return '';
  }

  /** "Vos données vont du 02/06/2026 au 18/11/2026." (shown when a filter returns nothing) */
  get dataRangeLabel(): string {
    if (!this.earliestDate || !this.latestDate) return '';
    const fmt = (d: Date) => d.toLocaleDateString('fr-FR');
    return `Vos données vont du ${fmt(this.earliestDate)} au ${fmt(this.latestDate)}.`;
  }

  private updateDataBounds() {
    const times = this.rows
      .map((r) => {
        const [y, m, d] = String(r.date)
          .substring(0, 10)
          .split('-')
          .map(Number);
        return new Date(y, (m || 1) - 1, d || 1).getTime();
      })
      .filter((t) => !isNaN(t));

    if (!times.length) {
      this.earliestDate = this.latestDate = null;
      return;
    }
    this.earliestDate = new Date(times.reduce((a, b) => Math.min(a, b)));
    this.latestDate = new Date(times.reduce((a, b) => Math.max(a, b)));
  }

  onSearchInput(value: string) {
    this.search = value;
    this.typing$.next();
  }

  setFrom(date: Date | null) {
    this.dateFrom = date;
    this.load$.next();
  }

  setTo(date: Date | null) {
    this.dateTo = date;
    this.load$.next();
  }

  setPreset(preset: Preset) {
    const to = new Date();
    const from = new Date();
    if (preset === '7d') from.setDate(to.getDate() - 6);
    else if (preset === '30d') from.setDate(to.getDate() - 29);
    else from.setDate(1);
    this.dateFrom = from;
    this.dateTo = to;
    this.load$.next();
  }

  clearFilters() {
    this.search = '';
    this.dateFrom = null;
    this.dateTo = null;
    this.load$.next();
  }

  private buildFilter(): ReportFilter {
    const filter: ReportFilter = {};
    if (this.dateFrom) filter.startDate = this.formatDate(this.dateFrom);
    if (this.dateTo) filter.endDate = this.formatDate(this.dateTo);
    if (this.search.trim()) filter.search = this.search.trim();
    return filter;
  }

  /** Local date as yyyy-MM-dd (toISOString would shift the day with the time zone). */
  private formatDate(date: Date): string {
    const d = new Date(date);
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${month}-${day}`;
  }

  private sum(type: ReportRow['type']): number {
    return this.rows
      .filter((r) => r.type === type)
      .reduce((total, r) => total + r.totalAmount, 0);
  }

  // =====================================================
  // Pagination
  // =====================================================
  onPageSizeChange(size: number) {
    this.pageSize = size;
    this.page = 1;
    this.refreshPagination();
  }

  goTo(page: number) {
    this.page = Math.min(Math.max(1, page), this.totalPages);
    this.refreshPagination();
  }

  private refreshPagination() {
    this.totalPages = Math.max(1, Math.ceil(this.rows.length / this.pageSize));
    this.page = Math.min(this.page, this.totalPages);

    const start = (this.page - 1) * this.pageSize;
    this.pagedRows = this.rows.slice(start, start + this.pageSize);
    this.rangeStart = this.rows.length ? start + 1 : 0;
    this.rangeEnd = start + this.pagedRows.length;

    const first = Math.max(1, Math.min(this.page - 2, this.totalPages - 4));
    const last = Math.min(this.totalPages, first + 4);
    this.pages = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  }

  // =====================================================
  // Downloads (the ONSSA register — follows the active filters)
  // =====================================================
  downloadExcel() {
    this.download(
      'excel',
      this.reportService.downloadExcel(this.buildFilter()),
      'xlsx',
      'Fichier Excel téléchargé.',
    );
  }

  downloadPdf() {
    this.download(
      'pdf',
      this.reportService.downloadPdf(this.buildFilter()),
      'pdf',
      'Fichier PDF téléchargé.',
    );
  }

  private download(
    kind: 'pdf' | 'excel',
    request: Observable<Blob>,
    extension: string,
    successMessage: string,
  ) {
    this.isDownloading = kind;
    request.subscribe({
      next: (blob) => {
        this.triggerDownload(blob, extension);
        this.isDownloading = null;
        this.messageService.add({
          severity: 'success',
          summary: 'Succès',
          detail: successMessage,
        });
      },
      error: () => {
        this.isDownloading = null;
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: `Erreur lors du téléchargement (${extension.toUpperCase()}).`,
        });
      },
    });
  }

  private triggerDownload(blob: Blob, extension: string) {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `registre_${new Date().toISOString().split('T')[0]}.${extension}`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }
}
