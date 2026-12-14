import { describe, expect, it } from 'vitest';
import { catalog } from '../helpers';
import { searchProducts } from '../../src/domain/catalog';
import { addLine, emptyCart, lineTotal, removeLine, replaceLine, setQty, subtotalOf, totalQty, qtyOfProduct } from '../../src/domain/cart';

describe('catálogo real', () => {
  it('tiene 14 categorías y 90 productos con ids únicos', () => {
    expect(catalog.categories).toHaveLength(14);
    const ids = catalog.categories.flatMap((c) => c.products.map((p) => p.id));
    expect(ids).toHaveLength(90);
    expect(new Set(ids).size).toBe(90);
  });
  it('las adiciones referenciadas existen', () => {
    for (const c of catalog.categories) for (const p of c.products) for (const a of p.addOnIds ?? []) expect(catalog.addOnById.has(a)).toBe(true);
  });
  it('búsqueda sin tildes ni mayúsculas', () => {
    const ids = searchProducts(catalog, 'SANDWICH');
    expect(ids.size).toBeGreaterThan(0);
    expect(searchProducts(catalog, 'sándwich')).toEqual(ids);
    expect(searchProducts(catalog, 'zzzz').size).toBe(0);
    expect(searchProducts(catalog, '   ').size).toBe(90);
  });
});

describe('carrito', () => {
  const burger = { productId: 'p007', addOnIds: ['a-tocineta'], note: 'sin cebolla' };
  it('línea = producto + adiciones + nota; total por línea', () => {
    const cart = addLine(catalog, emptyCart, burger, 2);
    expect(cart.lines).toHaveLength(1);
    expect(lineTotal(catalog, cart.lines[0]!)).toBe(2 * (18000 + 3000));
  });
  it('misma combinación (nota con distinto caso/tildes/espacios) fusiona cantidades', () => {
    let cart = addLine(catalog, emptyCart, burger, 1);
    cart = addLine(catalog, cart, { ...burger, note: '  Sin  CEBOLLA ' }, 1);
    expect(cart.lines).toHaveLength(1);
    expect(cart.lines[0]!.qty).toBe(2);
  });
  it('distinta adición o nota crea otra línea; el orden de adiciones sigue el catálogo', () => {
    let cart = addLine(catalog, emptyCart, { productId: 'p007', addOnIds: ['a-queso-extra', 'a-tocineta'], note: '' }, 1);
    expect(cart.lines[0]!.addOnIds).toEqual(['a-tocineta', 'a-queso-extra']);
    cart = addLine(catalog, cart, { productId: 'p007', addOnIds: [], note: '' }, 1);
    expect(cart.lines).toHaveLength(2);
  });
  it('ignora adiciones que el producto no admite y recorta la nota a 140', () => {
    const cart = addLine(catalog, emptyCart, { productId: 'p085', addOnIds: ['a-tocineta'], note: 'x'.repeat(300) }, 1);
    expect(cart.lines[0]!.addOnIds).toEqual([]);
    expect(cart.lines[0]!.note).toHaveLength(140);
  });
  it('lanza con producto inexistente o cantidad inválida', () => {
    expect(() => addLine(catalog, emptyCart, { productId: 'nope', addOnIds: [], note: '' }, 1)).toThrow();
    expect(() => addLine(catalog, emptyCart, { productId: 'p007', addOnIds: [], note: '' }, 0)).toThrow(RangeError);
  });
  it('setQty a 0 quita la línea; removeLine; subtotal; totalQty', () => {
    let cart = addLine(catalog, emptyCart, burger, 1);
    cart = addLine(catalog, cart, { productId: 'p085', addOnIds: [], note: '' }, 2);
    expect(subtotalOf(catalog, cart)).toBe(41000);
    expect(totalQty(cart)).toBe(3);
    expect(qtyOfProduct(cart, 'p085')).toBe(2);
    const k = cart.lines[1]!.key;
    expect(setQty(cart, k, 0).lines).toHaveLength(1);
    expect(removeLine(cart, cart.lines[0]!.key).lines).toHaveLength(1);
  });
  it('replaceLine reemplaza y fusiona si choca con otra línea', () => {
    let cart = addLine(catalog, emptyCart, burger, 1);
    cart = addLine(catalog, cart, { productId: 'p007', addOnIds: [], note: '' }, 1);
    const plainKey = cart.lines[1]!.key;
    const merged = replaceLine(catalog, cart, plainKey, burger, 3);
    expect(merged.lines).toHaveLength(1);
    expect(merged.lines[0]!.qty).toBe(4);
  });
});
