import { sanitizeFreeText } from './text';

export type DeliveryInput = { readonly name: string; readonly phone: string; readonly address: string };
export type DeliveryData = DeliveryInput;
export type DeliveryField = 'name' | 'phone' | 'address';
export type DeliveryResult = { readonly ok: true; readonly value: DeliveryData } | { readonly ok: false; readonly errors: Partial<Record<DeliveryField, string>> };

/** Celular colombiano: 10 dígitos que empiezan por 3 (acepta +57 / 57, espacios, guiones, paréntesis). */
export function normalizePhone(raw: string): string | null {
  let s = raw.replace(/[\s\-().]/g, '');
  if (s.startsWith('+')) s = s.slice(1);
  if (/^57\d{10}$/.test(s)) s = s.slice(2);
  return /^3\d{9}$/.test(s) ? s : null;
}

export function validateDelivery(input: DeliveryInput): DeliveryResult {
  const errors: Partial<Record<DeliveryField, string>> = {};
  const name = sanitizeFreeText(input.name).slice(0, 60);
  const address = sanitizeFreeText(input.address).slice(0, 120);
  const phone = normalizePhone(input.phone);
  if (name.length < 2) errors.name = 'Escribe tu nombre.';
  if (!phone) errors.phone = 'Revisa el número: debe tener 10 dígitos.';
  if (address.length < 5) errors.address = 'Escribe tu dirección completa.';
  if (Object.keys(errors).length > 0 || !phone) return { ok: false, errors };
  return { ok: true, value: { name, phone, address } };
}
