import { describe, expect, it } from 'vitest';
import { formatCop } from '../../src/domain/money';
import { normalizeText, sanitizeFreeText } from '../../src/domain/text';

describe('formatCop', () => {
  it('formatea pesos enteros con punto de miles', () => {
    expect(formatCop(0)).toBe('$0');
    expect(formatCop(5000)).toBe('$5.000');
    expect(formatCop(1000000)).toBe('$1.000.000');
  });
  it('rechaza valores que no son enteros >= 0', () => {
    expect(() => formatCop(-1)).toThrow(RangeError);
    expect(() => formatCop(1.5)).toThrow(RangeError);
    expect(() => formatCop(Number.NaN)).toThrow(RangeError);
  });
});

describe('texto', () => {
  it('normalizeText quita tildes, mayúsculas y espacios extra', () => {
    expect(normalizeText('  Sándwich   DE  Orégano ')).toBe('sandwich de oregano');
  });
  it('sanitizeFreeText elimina saltos de línea y marcas de formato de WhatsApp', () => {
    expect(sanitizeFreeText('sin *cebolla*\n_ni_ ~tomate~ `x`')).toBe('sin cebolla ni tomate x');
  });
});
