export const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  pesticide: 'Produits de protection des cultures',
  pesticides: 'Produits de protection des cultures',
  fertilizer: 'Engrais et amendements',
  fertilisant: 'Engrais et amendements',
  engrais: 'Engrais et amendements',
  tool: 'Outils agricoles et équipements',
  outil: 'Outils agricoles et équipements',
  outils: 'Outils agricoles et équipements',
  seeds: 'Semences et plants',
  semences: 'Semences et plants',
};

export function matchesText(search: string, name: string): boolean {
  const q = search.trim().toLowerCase();
  return !q || name.toLowerCase().includes(q);
}
