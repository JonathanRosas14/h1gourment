import type { Catalog } from './catalog';
import type { Cop } from './money';
import { normalizeText, sanitizeFreeText } from './text';

export const NOTE_MAX = 140;
export const QTY_MAX = 99;

export type Selection = { readonly productId: string; readonly addOnIds: readonly string[]; readonly note: string };
export type CartLine = Selection & { readonly key: string; readonly qty: number };
export type Cart = { readonly lines: readonly CartLine[] };

export const emptyCart: Cart = { lines: [] };

function checkQty(qty: number): void {
  if (!Number.isInteger(qty) || qty < 1 || qty > QTY_MAX) throw new RangeError(`Cantidad inválida: ${qty}`);
}

/** Deja la selección en forma canónica: adiciones válidas en orden del catálogo, nota limpia y ≤140. */
export function normalizeSelection(catalog: Catalog, sel: Selection): Selection {
  const product = catalog.productById.get(sel.productId);
  if (!product) throw new Error(`Producto desconocido: ${sel.productId}`);
  const allowed = new Set(product.addOnIds ?? []);
  const addOnIds = [...new Set(sel.addOnIds)]
    .filter((id) => allowed.has(id) && catalog.addOnById.has(id))
    .sort((a, b) => (catalog.addOnOrder.get(a) ?? 0) - (catalog.addOnOrder.get(b) ?? 0));
  const note = sanitizeFreeText(sel.note).slice(0, NOTE_MAX).trim();
  return { productId: sel.productId, addOnIds, note };
}

export function lineKey(sel: Selection): string {
  return `${sel.productId}|${sel.addOnIds.join(',')}|${normalizeText(sel.note)}`;
}

export function addLine(catalog: Catalog, cart: Cart, sel: Selection, qty: number): Cart {
  checkQty(qty);
  const s = normalizeSelection(catalog, sel);
  const key = lineKey(s);
  const i = cart.lines.findIndex((l) => l.key === key);
  if (i >= 0) {
    return { lines: cart.lines.map((l, j) => (j === i ? { ...l, qty: Math.min(QTY_MAX, l.qty + qty) } : l)) };
  }
  return { lines: [...cart.lines, { ...s, key, qty }] };
}

export function removeLine(cart: Cart, key: string): Cart {
  return { lines: cart.lines.filter((l) => l.key !== key) };
}

export function setQty(cart: Cart, key: string, qty: number): Cart {
  if (qty <= 0) return removeLine(cart, key);
  const q = Math.min(QTY_MAX, qty);
  return { lines: cart.lines.map((l) => (l.key === key ? { ...l, qty: q } : l)) };
}

/** Sustituye una línea (en su posición) por otra selección; si coincide con otra línea, se fusionan. */
export function replaceLine(catalog: Catalog, cart: Cart, oldKey: string, sel: Selection, qty: number): Cart {
  checkQty(qty);
  const s = normalizeSelection(catalog, sel);
  const key = lineKey(s);
  const idx = cart.lines.findIndex((l) => l.key === oldKey);
  if (idx < 0) return addLine(catalog, cart, sel, qty);
  const other = cart.lines.findIndex((l, j) => j !== idx && l.key === key);
  if (other >= 0) {
    const merged = cart.lines.map((l, j) => (j === other ? { ...l, qty: Math.min(QTY_MAX, l.qty + qty) } : l));
    return { lines: merged.filter((_, j) => j !== idx) };
  }
  return { lines: cart.lines.map((l, j) => (j === idx ? { ...s, key, qty } : l)) };
}

export function unitPrice(catalog: Catalog, line: Selection): Cop {
  const p = catalog.productById.get(line.productId);
  if (!p) throw new Error(`Producto desconocido: ${line.productId}`);
  return p.price + line.addOnIds.reduce((s, id) => s + (catalog.addOnById.get(id)?.price ?? 0), 0);
}

export function lineTotal(catalog: Catalog, line: CartLine): Cop {
  return unitPrice(catalog, line) * line.qty;
}

export function subtotalOf(catalog: Catalog, cart: Cart): Cop {
  return cart.lines.reduce((s, l) => s + lineTotal(catalog, l), 0);
}

export function totalQty(cart: Cart): number {
  return cart.lines.reduce((s, l) => s + l.qty, 0);
}

export function qtyOfProduct(cart: Cart, productId: string): number {
  return cart.lines.filter((l) => l.productId === productId).reduce((s, l) => s + l.qty, 0);
}
