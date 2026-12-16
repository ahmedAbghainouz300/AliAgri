import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { Provider } from '../../../../core/services/provider.service';
import { ApiError } from '../../../../core/utils/api-error';
import { FormFieldErrors } from '../../../../shared/forms/form-field-errors';
import {
  EMPTY_PROVIDER_FORM,
  ProviderFormValues,
  providerPreflight,
} from './provider-form.rules';

@Component({
  selector: 'app-provider-form',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, InputTextModule],
  templateUrl: './provider-form.component.html',
  styleUrl: './provider-form.component.css',
})
export class ProviderFormComponent implements OnChanges {
  @Input() visible = false;
  @Input() isEditing = false;
  @Input() initial: ProviderFormValues = { ...EMPTY_PROVIDER_FORM };
  @Input() editingId: number | null = null;
  @Input() providers: readonly Provider[] = [];
  @Input() saving = false;
  @Input() apiError: ApiError | null = null;

  @Output() save = new EventEmitter<ProviderFormValues>();
  @Output() cancel = new EventEmitter<void>();

  protected values: ProviderFormValues = { ...EMPTY_PROVIDER_FORM };
  protected readonly errors: FormFieldErrors;

  constructor() {
    this.errors = new FormFieldErrors(
      providerPreflight(
        () => this.values,
        () => this.editingId,
        () => this.providers,
      ),
    );
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.values = { ...this.initial };
      this.errors.reset();
    }
    if (changes['apiError'] && this.apiError) {
      this.errors.setApiError(this.apiError);
    }
  }

  protected submit(): void {
    this.errors.markSubmitted();
    if (!this.isValid()) return;
    this.save.emit(this.values);
  }

  protected onVisibleChange(visible: boolean): void {
    if (!visible) this.cancel.emit();
  }

  private isValid(): boolean {
    return !this.errors.get('name');
  }
}
