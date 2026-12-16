import { Product, Category, Unit } from '../../core/services/product.service';
import {
  StockStatus,
  STATUS_LABELS,
  getStockStatus,
} from './components/product-row/product-row.component';

export type StatusFilter = 'all' | StockStatus;
export type SortKey = 'name' | 'stock';

export interface SummaryCard {
  key: StatusFilter;
  label: string;
  icon: string;
  tone: 'blue' | 'green' | 'orange' | 'red';
  count: number;
}

export function buildSummary(products: readonly Product[]): SummaryCard[] {
  const count = (s: StockStatus) =>
    products.filter((p) => getStockStatus(p.stockQuantity) === s).length;

  return [
    {
      key: 'all',
      label: 'Total produits',
      icon: 'pi-box',
      tone: 'blue',
      count: products.length,
    },
    {
      key: 'success',
      label: 'Disponibles',
      icon: 'pi-check-circle',
      tone: 'green',
      count: count('success'),
    },
    {
      key: 'warning',
      label: 'Stock faible',
      icon: 'pi-exclamation-triangle',
      tone: 'orange',
      count: count('warning'),
    },
    {
      key: 'danger',
      label: 'En rupture',
      icon: 'pi-times-circle',
      tone: 'red',
      count: count('danger'),
    },
  ];
}

export interface ProductFilterValues {
  search: string;
  status: StatusFilter;
  categoryId: number | null;
}

/** Predicate: returns true when the product passes the current filter. */
export function matchesProduct(f: ProductFilterValues, p: Product): boolean {
  const q = f.search.trim().toLowerCase();
  return (
    (!q ||
      p.name.toLowerCase().includes(q) ||
      (p.licenseNumber ?? '').toLowerCase().includes(q)) &&
    (f.categoryId === null || p.categoryId === f.categoryId) &&
    (f.status === 'all' || getStockStatus(p.stockQuantity) === f.status)
  );
}

/** Comparator: returns negative when a < b in the current sort order. */
export function compareProducts(key: SortKey, dir: 'asc' | 'desc') {
  const d = dir === 'asc' ? 1 : -1;
  return (a: Product, b: Product): number =>
    key === 'name'
      ? a.name.localeCompare(b.name, 'fr') * d
      : (a.stockQuantity - b.stockQuantity) * d;
}

export function buildCsv(
  filtered: readonly Product[],
  categories: readonly Category[],
  units: readonly Unit[],
  unitLookup: (p: Product) => string,
): Blob {
  const categoryName = (id: number | null | undefined) =>
    categories.find((c) => c.id === id)?.name ?? '';
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  const rows: unknown[][] = [
    ['Produit', 'Licence', 'Catégorie', 'Quantité', 'Unité', 'Statut'],
    ...filtered.map((p) => [
      p.name,
      p.licenseNumber,
      categoryName(p.categoryId),
      p.stockQuantity,
      unitLookup(p),
      STATUS_LABELS[getStockStatus(p.stockQuantity)],
    ]),
  ];

  const csv = '\uFEFF' + rows.map((r) => r.map(esc).join(';')).join('\r\n');
  return new Blob([csv], { type: 'text/csv;charset=utf-8' });
}
