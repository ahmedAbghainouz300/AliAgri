import { Injectable, inject, signal } from '@angular/core';
import { Observable, defer, finalize, tap } from 'rxjs';
import {
  Customer,
  CustomerService,
} from '../../core/services/customer.service';
import { mapApiError } from '../../core/utils/map-api-error';

@Injectable()
export class CustomersFacade {
  private readonly customerService = inject(CustomerService);

  private readonly _customers = signal<Customer[]>([]);
  private readonly _loading = signal(true);
  private readonly _saving = signal(false);

  readonly customers = this._customers.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly saving = this._saving.asReadonly();

  load(): Observable<Customer[]> {
    return defer(() => {
      this._loading.set(true);
      return this.customerService.getCustomers().pipe(
        tap((customers) => this._customers.set(customers)),
        mapApiError<Customer[]>(),
        finalize(() => this._loading.set(false)),
      );
    });
  }

  create(payload: Partial<Customer>): Observable<Customer> {
    return defer(() => {
      this._saving.set(true);
      return this.customerService.createCustomer(payload as Customer).pipe(
        tap((created) => this._customers.update((list) => [...list, created])),
        mapApiError<Customer>(),
        finalize(() => this._saving.set(false)),
      );
    });
  }

  update(id: number, payload: Partial<Customer>): Observable<Customer> {
    return defer(() => {
      this._saving.set(true);
      return this.customerService.updateCustomer(id, payload as Customer).pipe(
        tap((updated) =>
          this._customers.update((list) =>
            list.map((c) => (c.id === id ? updated : c)),
          ),
        ),
        mapApiError<Customer>(),
        finalize(() => this._saving.set(false)),
      );
    });
  }

  delete(id: number): Observable<void> {
    return this.customerService.deleteCustomer(id).pipe(
      tap(() =>
        this._customers.update((list) => list.filter((c) => c.id !== id)),
      ),
      mapApiError<void>(),
    );
  }
}
