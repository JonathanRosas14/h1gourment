import { describe, expect, it } from 'vitest';
import { catalog } from '../helpers';
import { createOrderSession } from '../../src/application/orderSession';

const business = { name: 'H1 Gourmet', whatsappNumber: '573044661805', privacyNoticeVersion: '1.0-borrador', waUrlMaxLength: 2000, tipPercents: [0, 5, 10], tables: { min: 1, max: 10 } };
const sched = { timezone: 'America/Bogota', open: '11:00', close: '23:00', days: [0, 1, 2, 3, 4, 5, 6] };
const mk = (opts: { open?: boolean; mesa?: string | null } = {}) =>
  createOrderSession({ catalog, business, schedule: sched, now: () => new Date(Date.UTC(2026, 11, 14, opts.open === false ? 10 : 20, 0)), forceClosed: false, initialTable: opts.mesa ?? null });

describe('sesión de pedido', () => {
  it('mesa preseleccionada desde la URL; inválida => para llevar', () => {
    expect(mk({ mesa: '4' }).state.orderType).toBe('mesa');
    expect(mk({ mesa: '4' }).state.table).toBe('4');
    expect(mk({ mesa: '99' }).state.orderType).toBe('llevar');
  });
  it('carrito vacío no se puede enviar', () => {
    const r = mk({ mesa: '4' }).prepareOrder();
    expect(r).toMatchObject({ ok: false, reason: 'empty' });
  });
  it('mesa con carrito => enlace wa.me con el mensaje', () => {
    const s = mk({ mesa: '4' });
    s.addProduct({ productId: 'p017', addOnIds: [], note: '' }, 1);
    const r = s.prepareOrder();
    expect(r.ok).toBe(true);
    if (r.ok && r.plan.kind === 'link') {
      expect(r.plan.url.startsWith('https://wa.me/573044661805?text=')).toBe(true);
      expect(decodeURIComponent(r.plan.url)).toContain('Tipo: Mesa 4');
    }
  });
  it('propina inválida se ignora y se limita a 0/5/10', () => {
    const s = mk({ mesa: '4' });
    s.addProduct({ productId: 'p017', addOnIds: [], note: '' }, 1);
    s.setTip(10);
    expect(s.totals().tip).toBe(1400);
    s.setTip(15);
    expect(s.state.tipPercent).toBe(10);
  });
  it('domicilio exige datos y consentimiento', () => {
    const s = mk();
    s.addProduct({ productId: 'p041', addOnIds: [], note: '' }, 1);
    s.setOrderType('domicilio');
    let r = s.prepareOrder();
    expect(r).toMatchObject({ ok: false, reason: 'invalid' });
    if (!r.ok && r.reason === 'invalid') expect(Object.keys(r.errors).sort()).toEqual(['address', 'consent', 'name', 'phone']);
    s.setDelivery({ name: 'Ana', phone: '300 123 4567', address: 'Calle 10 # 5-20' });
    r = s.prepareOrder();
    expect(r).toMatchObject({ ok: false, reason: 'invalid' });
    s.setConsent(true);
    r = s.prepareOrder();
    expect(r.ok).toBe(true);
  });
  it('fuera de horario no envía', () => {
    const s = mk({ open: false, mesa: '4' });
    s.addProduct({ productId: 'p017', addOnIds: [], note: '' }, 1);
    expect(s.isOpen()).toBe(false);
    expect(s.prepareOrder()).toMatchObject({ ok: false, reason: 'closed' });
  });
  it('forceClosed (demo=cerrado) cierra aunque sea horario', () => {
    const s = createOrderSession({ catalog, business, schedule: sched, now: () => new Date(Date.UTC(2026, 11, 14, 20, 0)), forceClosed: true, initialTable: '4' });
    expect(s.isOpen()).toBe(false);
  });
  it('mesa tecleada fuera de rango da error de mesa', () => {
    const s = mk({ mesa: '4' });
    s.addProduct({ productId: 'p017', addOnIds: [], note: '' }, 1);
    s.setTable('11');
    const r = s.prepareOrder();
    expect(r).toMatchObject({ ok: false, reason: 'invalid' });
    if (!r.ok && r.reason === 'invalid') expect(Object.keys(r.errors)).toEqual(['table']);
  });
});
