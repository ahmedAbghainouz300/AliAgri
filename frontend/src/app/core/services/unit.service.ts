import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Unit } from './product.service';

export interface UnitPayload {
  name: string;
}

@Injectable({ providedIn: 'root' })
export class UnitService {
  private http = inject(HttpClient);
  private apiUrl = '/api/units';

  getUnits(): Observable<Unit[]> {
    return this.http.get<Unit[]>(this.apiUrl);
  }

  createUnit(unit: UnitPayload): Observable<Unit> {
    return this.http.post<Unit>(this.apiUrl, { name: unit.name });
  }

  updateUnit(id: number, unit: UnitPayload): Observable<Unit> {
    return this.http.put<Unit>(`${this.apiUrl}/${id}`, { name: unit.name });
  }

  deleteUnit(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
