import { PurchaseResponse } from '../../core/services/purchase.service';

export function matchesPurchase(search: string, p: PurchaseResponse): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return (
    p.provider.name.toLowerCase().includes(q) ||
    p.items.some((i) => i.productName.toLowerCase().includes(q))
  );
}
