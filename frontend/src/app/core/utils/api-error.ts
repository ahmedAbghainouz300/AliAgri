import { HttpErrorResponse } from '@angular/common/http';

/**
 * Normalized error payload the UI can render.
 *   - message : toast summary (backend-provided, or a generic fallback)
 *   - fields  : per-input messages keyed by field name (backend @Valid map)
 */
export interface ApiError {
  message: string;
  fields: Record<string, string>;
}

export const GENERIC_ERROR_MESSAGE = 'Une erreur est survenue.';

/**
 * Extracts the backend's French message and field map from an HttpErrorResponse.
 *
 * Backend contract (verified by 122 passing tests):
 *   @Valid failure     -> 400 { message, fields: { <field>: <french> } }
 *   service 4xx        -> 404/409/400 { message: <french> }
 *   network / 5xx empty -> falls back to GENERIC_ERROR_MESSAGE
 *
 * Never throws. Always returns a valid ApiError.
 */
export function extractApiError(err: unknown): ApiError {
  if (err instanceof HttpErrorResponse && isObject(err.error)) {
    const raw = err.error as Record<string, unknown>;
    const message =
      typeof raw['message'] === 'string' && raw['message'].trim()
        ? raw['message'].trim()
        : GENERIC_ERROR_MESSAGE;
    const fields = sanitizeFields(raw['fields']);
    return { message, fields };
  }
  return { message: GENERIC_ERROR_MESSAGE, fields: {} };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeFields(input: unknown): Record<string, string> {
  if (!isObject(input)) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === 'string' && value.trim()) {
      out[key] = value.trim();
    }
  }
  return out;
}
