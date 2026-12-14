import { describe, expect, it } from 'vitest';
import { parseTable } from '../../src/domain/table';
import { normalizePhone, validateDelivery } from '../../src/domain/delivery';

describe('mesa', () => {
  it('acepta 1..10', () => {
    for (let n = 1; n <= 10; n++) expect(parseTable(String(n), { min: 1, max: 10 })).toBe(n);
  });
  it('rechaza fuera de rango, decimales, vacío, texto y nulos', () => {
    for (const v of ['0', '11', '-1', '4.5', '', ' ', 'abc', '4abc', '1e1', '04x', null, undefined, '999999999999']) expect(parseTable(v, { min: 1, max: 10 })).toBeNull();
  });
  it('acepta espacios alrededor', () => expect(parseTable(' 4 ', { min: 1, max: 10 })).toBe(4));
});

describe('celular CO', () => {
  it('normaliza espacios, guiones, paréntesis y prefijo +57', () => {
    expect(normalizePhone('300 123 4567')).toBe('3001234567');
    expect(normalizePhone('+57 (300) 123-4567')).toBe('3001234567');
    expect(normalizePhone('573001234567')).toBe('3001234567');
  });
  it('devuelve null si no son 10 dígitos que empiezan por 3', () => {
    for (const v of ['300 12', '2001234567', '30012345678', '', 'abc', '3001234x67']) expect(normalizePhone(v)).toBeNull();
  });
});

describe('datos de domicilio', () => {
  const ok = { name: 'Ana Pérez', phone: '300 123 4567', address: 'Calle 10 # 5-20' };
  it('válidos', () => {
    const r = validateDelivery(ok);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toEqual({ name: 'Ana Pérez', phone: '3001234567', address: 'Calle 10 # 5-20' });
  });
  it('errores por campo', () => {
    const r = validateDelivery({ name: ' ', phone: '300 12', address: 'x' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['address', 'name', 'phone']);
  });
  it('un nombre solo con símbolos de formato se considera vacío', () => {
    const r = validateDelivery({ ...ok, name: '***' });
    expect(r.ok).toBe(false);
  });
});
