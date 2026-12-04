import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ReportRow {
  id: number;
  type: 'VENTE' | 'ACHAT';
  date: string;
  partyName: string;
  partyId: string;
  productName: string;
  licenseNumber: string;
  unit: string;
  quantity: number;
  price: number;
  totalAmount: number;
}

export interface ReportFilter {
  /** yyyy-MM-dd */
  startDate?: string;
  /** yyyy-MM-dd */
  endDate?: string;
  /** Free text, matched on every text field by the backend (LIKE). */
  search?: string;
}

@Injectable({
  providedIn: 'root',
})
export class ReportService {
  private http = inject(HttpClient);
  private apiUrl = '/api/reports';

  getReportData(filter: ReportFilter): Observable<ReportRow[]> {
    let params = new HttpParams();
    if (filter.startDate) params = params.set('startDate', filter.startDate);
    if (filter.endDate) params = params.set('endDate', filter.endDate);
    if (filter.search?.trim()) params = params.set('search', filter.search.trim());

    return this.http.get<ReportRow[]>(`${this.apiUrl}/data`, { params });
  }

  /** Full ONSSA register (not affected by the on-screen filters). */
  downloadExcel(): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/excel`, { responseType: 'blob' });
  }

  /** Full ONSSA register (not affected by the on-screen filters). */
  downloadPdf(): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/pdf`, { responseType: 'blob' });
  }
}
