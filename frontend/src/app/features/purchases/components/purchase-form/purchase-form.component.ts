import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputNumberModule } from 'primeng/inputnumber';
import { Product } from '../../../../core/services/product.service';
import { Provider } from '../../../../core/services/provider.service';
import { ApiError } from '../../../../core/utils/api-error';
import { FormFieldErrors } from '../../../../shared/forms/form-field-errors';
import { Notifier } from '../../../../shared/notifications/notifier.service';
import {
  CartItem,
  EMPTY_PURCHASE_FORM,
  PurchaseFormValues,
  purchasePreflight,
} from './purchase-form.rules';

@Component({
  selector: 'app-purchase-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    DropdownModule,
    InputNumberModule,
  ],
  templateUrl: './purchase-form.component.html',
  styleUrl: './purchase-form.component.css',
})
export class PurchaseFormComponent implements OnChanges {
  @Input() visible = false;
  @Input() providers: Provider[] = [];
  @Input() products: Product[] = [];
  @Input() saving = false;
  @Input() apiError: ApiError | null = null;

  @Output() save = new EventEmitter<PurchaseFormValues>();
  @Output() cancel = new EventEmitter<void>();

  private readonly notifier = inject(Notifier);

  protected values: PurchaseFormValues = { ...EMPTY_PURCHASE_FORM };
  protected selectedProductId: number | null = null;
  protected selectedQuantity = 1;
  protected selectedPrice = 0;

  protected readonly errors: FormFieldErrors;

  constructor() {
    this.errors = new FormFieldErrors(purchasePreflight(() => this.values));
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.values = { ...EMPTY_PURCHASE_FORM, items: [] };
      this.resetAddItemRow();
      this.errors.reset();
    }
    if (changes['apiError'] && this.apiError) {
      this.errors.setApiError(this.apiError);
    }
  }

  protected addItem(): void {
    if (!this.selectedProductId || this.selectedQuantity <= 0) {
      this.notifier.show(
        'warn',
        'Champs requis',
        'Sélectionnez un produit et une quantité.',
        5000,
      );
      return;
    }

    const prod = this.products.find((p) => p.id === this.selectedProductId);
    if (!prod) return;

    const newItem: CartItem = {
      productId: prod.id!,
      productName: prod.name,
      quantity: this.selectedQuantity,
      price: this.selectedPrice,
    };

    this.values.items = [...this.values.items, newItem];
    this.resetAddItemRow();
  }

  protected removeItem(index: number): void {
    this.values.items = this.values.items.filter((_, i) => i !== index);
  }

  protected getTotal(): number {
    return this.values.items.reduce(
      (sum, item) => sum + item.quantity * item.price,
      0,
    );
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
    return !this.errors.get('providerId') && !this.errors.get('items');
  }

  private resetAddItemRow(): void {
    this.selectedProductId = null;
    this.selectedQuantity = 1;
    this.selectedPrice = 0;
  }
}
