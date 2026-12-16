// frontend/src/app/core/utils/map-api-error.ts
import { MonoTypeOperatorFunction, catchError, throwError } from 'rxjs';
import { extractApiError, ApiError } from './api-error';

export type { ApiError }; // Re-export the single source of truth

export function mapApiError<T>(): MonoTypeOperatorFunction<T> {
  return catchError((error) => throwError(() => extractApiError(error)));
}
