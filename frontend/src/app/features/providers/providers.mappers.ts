import { Provider } from '../../core/services/provider.service';

export function matchesProvider(search: string, p: Provider): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return p.name.toLowerCase().includes(q);
}
