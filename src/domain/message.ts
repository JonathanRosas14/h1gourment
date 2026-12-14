import type { Cart } from './cart';
import { lineTotal } from './cart';
import type { Catalog } from './catalog';
import type { DeliveryData } from './delivery';
import { formatCop } from './money';
import type { Totals } from './totals';
import { sanitizeFreeText } from './text';

export type OrderKind =
  | { readonly type: 'mesa'; readonly table: number }
  | { readonly type: 'llevar' }
  | { readonly type: 'domicilio'; readonly customer: DeliveryData; readonly consent: boolean };

export type MessageMode = 'full' | 'compact';
export type BusinessInfo = { readonly name: string; readonly privacyNoticeVersion: string };
export type OrderContext = { readonly business: BusinessInfo; readonly catalog: Catalog; readonly cart: Cart; readonly totals: Totals; readonly order: OrderKind };

export function buildOrderMessage(ctx: OrderContext & { readonly mode: MessageMode }): string {
  const { business, catalog, cart, totals, order, mode } = ctx;
  const full = mode === 'full';
  const L: string[] = [`*Pedido ${business.name}*`];

  if (order.type === 'mesa') L.push(`Tipo: Mesa ${order.table}`);
  else if (order.type === 'llevar') L.push('Tipo: Para llevar');
  else {
    if (!order.consent) throw new Error('consent_required: el domicilio exige autorización de tratamiento de datos');
    L.push(
      'Tipo: Domicilio',
      `Nombre: ${sanitizeFreeText(order.customer.name)}`,
      `Teléfono: ${order.customer.phone}`,
      `Dirección: ${sanitizeFreeText(order.customer.address)}`,
      'Costo de domicilio: se confirma por WhatsApp',
    );
  }
  if (full) L.push('--');

  for (const line of cart.lines) {
    const name = catalog.productById.get(line.productId)?.name ?? line.productId;
    L.push(full ? `${line.qty} x ${name} - ${formatCop(lineTotal(catalog, line))}` : `${line.qty} x ${name}`);
    for (const id of line.addOnIds) {
      const a = catalog.addOnById.get(id);
      if (a) L.push(full ? `   + ${a.name} (${formatCop(a.price)})` : `   + ${a.name}`);
    }
    if (line.note) L.push(`   Nota: ${line.note}`);
  }

  if (full) L.push('--', `Subtotal: ${formatCop(totals.subtotal)}`);
  if (totals.tip > 0) L.push(`Propina voluntaria: ${formatCop(totals.tip)}`);
  L.push(`*Total: ${formatCop(totals.total)}*`);
  if (order.type === 'domicilio') L.push(`Autorizó tratamiento de datos personales (aviso v${business.privacyNoticeVersion}, privacidad.html): sí`);
  return L.join('\n');
}

export function buildWaUrl(number: string, message: string | null): string {
  if (!/^57\d{10}$/.test(number)) throw new TypeError(`Número de WhatsApp inválido: ${number}`);
  return `https://wa.me/${number}` + (message === null ? '' : `?text=${encodeURIComponent(message)}`);
}

export type DispatchPlan =
  | { readonly kind: 'link'; readonly mode: MessageMode; readonly url: string }
  | { readonly kind: 'copy-and-open'; readonly text: string; readonly url: string };

export function planDispatch(ctx: OrderContext, waNumber: string, maxUrlLength: number): DispatchPlan {
  const fullText = buildOrderMessage({ ...ctx, mode: 'full' });
  const fullUrl = buildWaUrl(waNumber, fullText);
  if (fullUrl.length <= maxUrlLength) return { kind: 'link', mode: 'full', url: fullUrl };
  const compactUrl = buildWaUrl(waNumber, buildOrderMessage({ ...ctx, mode: 'compact' }));
  if (compactUrl.length <= maxUrlLength) return { kind: 'link', mode: 'compact', url: compactUrl };
  return { kind: 'copy-and-open', text: fullText, url: buildWaUrl(waNumber, null) };
}
