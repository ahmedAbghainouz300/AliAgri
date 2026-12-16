export interface CartItem {
  productId: number;
  productName: string;
  quantity: number;
  price: number;
}

export interface PurchaseFormValues {
  providerId: number | null;
  items: CartItem[];
}

export const EMPTY_PURCHASE_FORM: PurchaseFormValues = {
  providerId: null,
  items: [],
};

export function purchasePreflight(get: () => PurchaseFormValues) {
  return {
    providerId: () =>
      get().providerId === null || get().providerId === undefined
        ? 'Le fournisseur est obligatoire.'
        : null,
    items: () =>
      get().items.length === 0
        ? "L'achat doit contenir au moins une ligne."
        : null,
  };
}
