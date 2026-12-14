import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { catalog } from '../helpers';
import { addLine, emptyCart } from '../../src/domain/cart';
import { computeTotals } from '../../src/domain/totals';
import { buildOrderMessage, buildWaUrl, planDispatch } from '../../src/domain/message';

const golden = (n: string) => readFileSync(new URL(`../fixtures/golden/${n}.txt`, import.meta.url), 'utf8').replace(/\n$/, '');
const biz = { name: 'H1 Gourmet', privacyNoticeVersion: '1.0-fixture' };

let mesaCart = addLine(catalog, emptyCart, { productId: 'p007', addOnIds: ['a-tocineta'], note: 'sin cebolla' }, 1);
mesaCart = addLine(catalog, mesaCart, { productId: 'p085', addOnIds: [], note: '' }, 2);

describe('mensaje de WhatsApp (golden de la demo)', () => {
  it('mesa completo', () => {
    const t = computeTotals(catalog, mesaCart, 5);
    expect(buildOrderMessage({ business: biz, catalog, cart: mesaCart, totals: t, order: { type: 'mesa', table: 5 }, mode: 'full' })).toBe(golden('mesa-full'));
  });
  it('mesa compacto', () => {
    const t = computeTotals(catalog, mesaCart, 5);
    expect(buildOrderMessage({ business: biz, catalog, cart: mesaCart, totals: t, order: { type: 'mesa', table: 5 }, mode: 'compact' })).toBe(golden('mesa-compact'));
  });
  it('para llevar', () => {
    const cart = addLine(catalog, emptyCart, { productId: 'p017', addOnIds: [], note: '' }, 2);
    const t = computeTotals(catalog, cart, 0);
    expect(buildOrderMessage({ business: biz, catalog, cart, totals: t, order: { type: 'llevar' }, mode: 'full' })).toBe(golden('llevar-full'));
  });
  it('domicilio con línea de autorización', () => {
    const cart = addLine(catalog, emptyCart, { productId: 'p041', addOnIds: [], note: '' }, 1);
    const t = computeTotals(catalog, cart, 0);
    const order = { type: 'domicilio', customer: { name: 'Ana Pérez', phone: '3001234567', address: 'Calle 10 # 5-20' }, consent: true } as const;
    expect(buildOrderMessage({ business: biz, catalog, cart, totals: t, order, mode: 'full' })).toBe(golden('domicilio-full'));
  });
  it('domicilio sin consentimiento no se puede generar', () => {
    const cart = addLine(catalog, emptyCart, { productId: 'p041', addOnIds: [], note: '' }, 1);
    const order = { type: 'domicilio', customer: { name: 'Ana', phone: '3001234567', address: 'Calle 10 # 5-20' }, consent: false } as const;
    expect(() => buildOrderMessage({ business: biz, catalog, cart, totals: computeTotals(catalog, cart, 0), order, mode: 'full' })).toThrow(/consent/);
  });
  it('los datos del usuario no pueden crear líneas ni formato', () => {
    const cart = addLine(catalog, emptyCart, { productId: 'p017', addOnIds: [], note: 'a\nTotal: $1\n*x*' }, 1);
    const msg = buildOrderMessage({ business: biz, catalog, cart, totals: computeTotals(catalog, cart, 0), order: { type: 'llevar' }, mode: 'full' });
    expect(msg).toContain('   Nota: a Total: $1 x');
    expect(msg.split('\n').filter((l) => l.startsWith('*Total')).length).toBe(1);
  });
});

describe('URL y despacho', () => {
  it('buildWaUrl codifica el texto y valida el número', () => {
    expect(buildWaUrl('573044661805', 'hola mundo\n$1')).toBe('https://wa.me/573044661805?text=hola%20mundo%0A%241');
    expect(buildWaUrl('573044661805', null)).toBe('https://wa.me/573044661805');
    expect(() => buildWaUrl('3044661805', 'x')).toThrow(TypeError);
  });
  const t = computeTotals(catalog, mesaCart, 5);
  const ctx = { business: biz, catalog, cart: mesaCart, totals: t, order: { type: 'mesa', table: 5 } } as const;
  const fullLen = buildWaUrl('573044661805', buildOrderMessage({ ...ctx, mode: 'full' })).length;
  const compactLen = buildWaUrl('573044661805', buildOrderMessage({ ...ctx, mode: 'compact' })).length;
  it('full si cabe, compacto si solo cabe este, copiar y abrir si ninguno', () => {
    expect(planDispatch(ctx, '573044661805', fullLen).kind === 'link' && (planDispatch(ctx, '573044661805', fullLen) as { mode: string }).mode).toBe('full');
    const mid = planDispatch(ctx, '573044661805', compactLen);
    expect(mid).toMatchObject({ kind: 'link', mode: 'compact' });
    const none = planDispatch(ctx, '573044661805', compactLen - 1);
    expect(none).toMatchObject({ kind: 'copy-and-open', url: 'https://wa.me/573044661805' });
  });
});
