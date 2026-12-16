import { Injectable, inject } from '@angular/core';
import { MessageService } from 'primeng/api';

export type ToastSeverity = 'success' | 'info' | 'warn' | 'error';

@Injectable()
export class Notifier {
  private readonly messages = inject(MessageService);

  show(
    severity: ToastSeverity,
    summary: string,
    detail: string,
    life?: number,
  ): void {
    this.messages.add({ severity, summary, detail, ...(life ? { life } : {}) });
  }

  success(detail: string, life?: number): void {
    this.show('success', 'Succès', detail, life);
  }

  error(detail: string, life?: number): void {
    this.show('error', 'Erreur', detail, life);
  }
}
