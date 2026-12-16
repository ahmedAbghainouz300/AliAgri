import { Customer } from '../../core/services/customer.service';

export function matchesCustomer(search: string, c: Customer): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return (
    c.name.toLowerCase().includes(q) ||
    !!(c.idCardNumber && c.idCardNumber.toLowerCase().includes(q))
  );
}
