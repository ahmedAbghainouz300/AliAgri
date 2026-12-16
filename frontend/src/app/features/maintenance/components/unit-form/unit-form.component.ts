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
import { ApiError } from '../../../../core/utils/api-error';
import { FormFieldErrors } from '../../../../shared/forms/form-field-errors';
import {
  EMPTY_UNIT_FORM,
  UnitFormValues,
  unitPreflight,
} from './unit-form.rules';

@Component({
  selector: 'app-unit-form',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, InputTextModule],
  templateUrl: './unit-form.component.html',
  styleUrl: './unit-form.component.css',
})
export class UnitFormComponent implements OnChanges {
  @Input() visible = false;
  @Input() isEditing = false;
  @Input() initial: UnitFormValues = { ...EMPTY_UNIT_FORM };
  @Input() editingId: number | null = null;
  @Input() units: readonly { id: number; name: string }[] = [];
  @Input() saving = false;
  @Input() apiError: ApiError | null = null;

  @Output() save = new EventEmitter<UnitFormValues>();
  @Output() cancel = new EventEmitter<void>();

  protected values: UnitFormValues = { ...EMPTY_UNIT_FORM };
  protected readonly errors: FormFieldErrors;

  constructor() {
    this.errors = new FormFieldErrors(
      unitPreflight(
        () => this.values,
        () => this.editingId,
        () => this.units,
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
    if (this.errors.get('name')) return;
    this.save.emit(this.values);
  }

  protected onVisibleChange(visible: boolean): void {
    if (!visible) this.cancel.emit();
  }
}
