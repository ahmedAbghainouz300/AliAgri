export type PreflightRules = Record<string, () => string | null>;

export class FormFieldErrors {
  submitted = false;
  toastMessage: string | null = null;
  private apiFields: Record<string, string> = {};

  constructor(private readonly preflight: PreflightRules = {}) {}

  markSubmitted(): void {
    this.submitted = true;
    this.toastMessage = null;
    this.apiFields = {};
  }

  setApiError(error: {
    message: string;
    fields: Record<string, string>;
  }): void {
    this.toastMessage = error.message;
    this.apiFields = error.fields;
  }

  reset(): void {
    this.submitted = false;
    this.toastMessage = null;
    this.apiFields = {};
  }

  get(name: string): string | null {
    if (this.apiFields[name]) return this.apiFields[name];
    return this.submitted ? (this.preflight[name]?.() ?? null) : null;
  }
}
