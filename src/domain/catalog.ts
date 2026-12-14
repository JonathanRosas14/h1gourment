import type { Cop } from './money';
import { normalizeText } from './text';

export type AddOn = { readonly id: string; readonly name: string; readonly price: Cop };
export type Product = { readonly id: string; readonly name: string; readonly description?: string; readonly price: Cop; readonly addOnIds?: readonly string[] };
export type Category = { readonly id: string; readonly name: string; readonly note?: string; readonly products: readonly Product[] };
export type CatalogData = { readonly addOns: readonly AddOn[]; readonly categories: readonly Category[] };

export type Catalog = CatalogData & {
  readonly productById: ReadonlyMap<string, Product>;
  readonly categoryOfProduct: ReadonlyMap<string, Category>;
  readonly addOnById: ReadonlyMap<string, AddOn>;
  /** Posición de cada adición en el catálogo (orden canónico de las líneas y del mensaje). */
  readonly addOnOrder: ReadonlyMap<string, number>;
};

export function indexCatalog(data: CatalogData): Catalog {
  const productById = new Map<string, Product>();
  const categoryOfProduct = new Map<string, Category>();
  for (const c of data.categories) {
    for (const p of c.products) {
      if (productById.has(p.id)) throw new Error(`Producto duplicado: ${p.id}`);
      productById.set(p.id, p);
      categoryOfProduct.set(p.id, c);
    }
  }
  return {
    ...data,
    productById,
    categoryOfProduct,
    addOnById: new Map(data.addOns.map((a) => [a.id, a])),
    addOnOrder: new Map(data.addOns.map((a, i) => [a.id, i])),
  };
}

/** Ids de producto que coinciden con la búsqueda (sin tildes, todas las palabras). Vacío => todos. */
export function searchProducts(catalog: Catalog, query: string): Set<string> {
  const words = normalizeText(query).split(' ').filter(Boolean);
  const out = new Set<string>();
  for (const c of catalog.categories) {
    for (const p of c.products) {
      const hay = normalizeText(`${p.name} ${p.description ?? ''} ${c.name}`);
      if (words.every((w) => hay.includes(w))) out.add(p.id);
    }
  }
  return out;
}
