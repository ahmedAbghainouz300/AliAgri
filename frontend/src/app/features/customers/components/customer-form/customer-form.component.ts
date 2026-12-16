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
import { Customer } from '../../../../core/services/customer.service';
import { ApiError } from '../../../../core/utils/api-error';
import { FormFieldErrors } from '../../../../shared/forms/form-field-errors';
import {
  EMPTY_CUSTOMER_FORM,
  CustomerFormValues,
  customerPreflight,
} from './customer-form.rules';

@Component({
  selector: 'app-customer-form',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, InputTextModule],
  templateUrl: './customer-form.component.html',
  styleUrl: './customer-form.component.css',
})
export class CustomerFormComponent implements OnChanges {
  @Input() visible = false;
  @Input() isEditing = false;
  @Input() initial: CustomerFormValues = { ...EMPTY_CUSTOMER_FORM };
  @Input() editingId: number | null = null;
  @Input() customers: readonly Customer[] = [];
  @Input() saving = false;
  @Input() apiError: ApiError | null = null;

  @Output() save = new EventEmitter<CustomerFormValues>();
  @Output() cancel = new EventEmitter<void>();

  protected values: CustomerFormValues = { ...EMPTY_CUSTOMER_FORM };
  protected readonly errors: FormFieldErrors;

  constructor() {
    this.errors = new FormFieldErrors(
      customerPreflight(
        () => this.values,
        () => this.editingId,
        () => this.customers,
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
