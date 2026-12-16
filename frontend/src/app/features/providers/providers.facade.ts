import { Injectable, inject, signal } from '@angular/core';
import { Observable, defer, finalize, tap } from 'rxjs';
import {
  Provider,
  ProviderService,
} from '../../core/services/provider.service';
import { mapApiError } from '../../core/utils/map-api-error';

@Injectable()
export class ProvidersFacade {
  private readonly providerService = inject(ProviderService);

  private readonly _providers = signal<Provider[]>([]);
  private readonly _loading = signal(true);
  private readonly _saving = signal(false);

  readonly providers = this._providers.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly saving = this._saving.asReadonly();

  load(): Observable<Provider[]> {
    return defer(() => {
      this._loading.set(true);
      return this.providerService.getProviders().pipe(
        tap((providers) => this._providers.set(providers)),
        mapApiError<Provider[]>(),
        finalize(() => this._loading.set(false)),
      );
    });
  }

  create(payload: Partial<Provider>): Observable<Provider> {
    return defer(() => {
      this._saving.set(true);
      return this.providerService.createProvider(payload as Provider).pipe(
        tap((created) => this._providers.update((list) => [...list, created])),
        mapApiError<Provider>(),
        finalize(() => this._saving.set(false)),
      );
    });
  }

  update(id: number, payload: Partial<Provider>): Observable<Provider> {
    return defer(() => {
      this._saving.set(true);
      return this.providerService.updateProvider(id, payload as Provider).pipe(
        tap((updated) =>
          this._providers.update((list) =>
            list.map((p) => (p.id === id ? updated : p)),
          ),
        ),
        mapApiError<Provider>(),
        finalize(() => this._saving.set(false)),
      );
    });
  }

  delete(id: number): Observable<void> {
    return this.providerService.deleteProvider(id).pipe(
      tap(() =>
        this._providers.update((list) => list.filter((p) => p.id !== id)),
      ),
      mapApiError<void>(),
    );
  }
}
