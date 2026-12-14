import { addLine, emptyCart, qtyOfProduct, removeLine, replaceLine, setQty, totalQty, type Cart, type Selection } from '../domain/cart';
import type { Catalog } from '../domain/catalog';
import { validateDelivery } from '../domain/delivery';
import { planDispatch, type DispatchPlan, type OrderKind } from '../domain/message';
import { isOpenAt, type Schedule } from '../domain/schedule';
import { parseTable, type TableRange } from '../domain/table';
import { tipOptions } from '../domain/tip';
import { computeTotals, type Totals } from '../domain/totals';

export type OrderType = 'mesa' | 'llevar' | 'domicilio';
export type FieldError = 'table' | 'name' | 'phone' | 'address' | 'consent';

export type OrderState = {
  cart: Cart;
  tipPercent: number;
  orderType: OrderType;
  table: string; // texto tal cual lo escribe el usuario
  delivery: { name: string; phone: string; address: string };
  consent: boolean;
};

export type BusinessConfig = {
  name: string;
  whatsappNumber: string;
  privacyNoticeVersion: string;
  waUrlMaxLength: number;
  tipPercents: readonly number[];
  tables: TableRange;
};

export type SessionDeps = {
  catalog: Catalog;
  business: BusinessConfig;
  schedule: Schedule;
  now: () => Date;
  forceClosed: boolean;
  initialTable: string | null;
};

export type PrepareResult =
  | { ok: true; plan: DispatchPlan }
  | { ok: false; reason: 'empty' | 'closed' }
  | { ok: false; reason: 'invalid'; errors: Partial<Record<FieldError, string>> };

export const ERR = {
  table: 'Escribe un número de mesa del 1 al 10.',
  consent: 'Necesitamos tu autorización para enviar el pedido.',
};

export function createOrderSession(deps: SessionDeps) {
  const { catalog, business } = deps;
  const listeners = new Set<() => void>();
  const initial = parseTable(deps.initialTable, business.tables);
  const state: OrderState = {
    cart: emptyCart,
    tipPercent: 0,
    orderType: initial !== null ? 'mesa' : 'llevar',
    table: initial !== null ? String(initial) : '',
    delivery: { name: '', phone: '', address: '' },
    consent: false,
  };
  const emit = () => listeners.forEach((l) => l());

  const api = {
    state,
    /** Mesa válida venida de la URL (para el rótulo de estado). */
    urlTable: initial,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    /** Reevalúa lo que depende del reloj (horario). */
    refresh: emit,
    isOpen: () => !deps.forceClosed && isOpenAt(deps.schedule, deps.now()),
    count: () => totalQty(state.cart),
    qtyOf: (productId: string) => qtyOfProduct(state.cart, productId),
    totals: (): Totals => computeTotals(catalog, state.cart, state.tipPercent),
    tipOptions: () => tipOptions(computeTotals(catalog, state.cart, 0).subtotal, business.tipPercents),
    addProduct(sel: Selection, qty: number) {
      state.cart = addLine(catalog, state.cart, sel, qty);
      emit();
    },
    updateLine(key: string, sel: Selection, qty: number) {
      state.cart = replaceLine(catalog, state.cart, key, sel, qty);
      emit();
    },
    setLineQty(key: string, qty: number) {
      state.cart = setQty(state.cart, key, qty);
      emit();
    },
    removeLine(key: string) {
      state.cart = removeLine(state.cart, key);
      emit();
    },
    setTip(percent: number) {
      if (business.tipPercents.includes(percent)) state.tipPercent = percent;
      emit();
    },
    setOrderType(t: OrderType) {
      state.orderType = t;
      emit();
    },
    setTable(raw: string) {
      state.table = raw;
    },
    setDelivery(d: Partial<OrderState['delivery']>) {
      state.delivery = { ...state.delivery, ...d };
    },
    setConsent(v: boolean) {
      state.consent = v;
    },
    /** Valida y construye el plan de envío. No abre nada: eso es de infraestructura. */
    prepareOrder(): PrepareResult {
      if (!api.isOpen()) return { ok: false, reason: 'closed' };
      if (state.cart.lines.length === 0) return { ok: false, reason: 'empty' };
      const errors: Partial<Record<FieldError, string>> = {};
      let order: OrderKind | null = null;
      if (state.orderType === 'mesa') {
        const table = parseTable(state.table, business.tables);
        if (table === null) errors.table = ERR.table;
        else order = { type: 'mesa', table };
      } else if (state.orderType === 'llevar') {
        order = { type: 'llevar' };
      } else {
        const r = validateDelivery(state.delivery);
        if (!r.ok) Object.assign(errors, r.errors);
        if (!state.consent) errors.consent = ERR.consent;
        if (r.ok && state.consent) order = { type: 'domicilio', customer: r.value, consent: true };
      }
      if (!order || Object.keys(errors).length > 0) return { ok: false, reason: 'invalid', errors };
      const plan = planDispatch(
        { business: { name: business.name, privacyNoticeVersion: business.privacyNoticeVersion }, catalog, cart: state.cart, totals: api.totals(), order },
        business.whatsappNumber,
        business.waUrlMaxLength,
      );
      return { ok: true, plan };
    },
  };
  return api;
}

export type OrderSession = ReturnType<typeof createOrderSession>;
