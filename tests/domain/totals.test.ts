import { describe, expect, it } from 'vitest';
import { catalog } from '../helpers';
import { addLine, emptyCart } from '../../src/domain/cart';
import { computeTotals } from '../../src/domain/totals';
import { tipFor, tipOptions } from '../../src/domain/tip';

describe('propina', () => {
  it('0 % y valores inválidos dan 0', () => {
    expect(tipFor(41000, 0)).toBe(0);
    expect(tipFor(41000, -5)).toBe(0);
    expect(tipFor(41000, 7.5)).toBe(0);
    expect(tipFor(41000, 15)).toBe(0);
    expect(tipFor(0, 10)).toBe(0);
  });
  it('5 % y 10 % del subtotal, redondeo al múltiplo de 50 (mitades hacia arriba)', () => {
    expect(tipFor(41000, 5)).toBe(2050);
    expect(tipFor(41000, 10)).toBe(4100);
    expect(tipFor(1010, 5)).toBe(50);
    expect(tipFor(2400, 5)).toBe(100);
    expect(tipFor(2500, 5)).toBe(150);
  });
  it('nunca supera el 10 % aunque el redondeo lo haría', () => {
    // 10 % de 1250 = 125 -> redondeado a 50 sería 150 (>10 %): se recorta a 125
    expect(tipFor(1250, 10)).toBe(125);
    for (const s of [1, 7, 99, 1249, 1250, 3333, 41000, 57001]) for (const p of [5, 10]) expect(tipFor(s, p)).toBeLessThanOrEqual(Math.floor(s / 10));
  });
  it('tipOptions devuelve 0, 5 y 10 con su monto', () => {
    expect(tipOptions(20000, [0, 5, 10, 15])).toEqual([
      { percent: 0, amount: 0 },
      { percent: 5, amount: 1000 },
      { percent: 10, amount: 2000 },
    ]);
  });
});

describe('totales', () => {
  it('1 hamburguesa con tocineta + 2 jugos, propina 5 % = 43.050', () => {
    let cart = addLine(catalog, emptyCart, { productId: 'p007', addOnIds: ['a-tocineta'], note: '' }, 1);
    cart = addLine(catalog, cart, { productId: 'p085', addOnIds: [], note: '' }, 2);
    expect(computeTotals(catalog, cart, 5)).toEqual({ subtotal: 41000, tip: 2050, total: 43050 });
    expect(computeTotals(catalog, cart, 0)).toEqual({ subtotal: 41000, tip: 0, total: 41000 });
  });
});
