import { subtotalOf, type Cart } from './cart';
import type { Catalog } from './catalog';
import type { Cop } from './money';
import { tipFor } from './tip';

export type Totals = { readonly subtotal: Cop; readonly tip: Cop; readonly total: Cop };

export function computeTotals(catalog: Catalog, cart: Cart, tipPercent: number): Totals {
  const subtotal = subtotalOf(catalog, cart);
  const tip = tipFor(subtotal, tipPercent);
  return { subtotal, tip, total: subtotal + tip };
}
