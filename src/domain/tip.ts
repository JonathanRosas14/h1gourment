import type { Cop } from './money';

export const MAX_TIP_PERCENT = 10;
const STEP = 50;

/** Propina voluntaria: percent % del subtotal, redondeada al múltiplo de 50 más cercano (mitades hacia arriba) y nunca > 10 %. */
export function tipFor(subtotal: Cop, percent: number): Cop {
  if (!Number.isInteger(subtotal) || subtotal < 0) throw new RangeError(`Subtotal inválido: ${subtotal}`);
  if (!Number.isInteger(percent) || percent < 1 || percent > MAX_TIP_PERCENT || subtotal === 0) return 0;
  const rounded = Math.round((subtotal * percent) / 100 / STEP) * STEP;
  return Math.min(rounded, Math.floor((subtotal * MAX_TIP_PERCENT) / 100));
}

export type TipOption = { readonly percent: number; readonly amount: Cop };

export function tipOptions(subtotal: Cop, percents: readonly number[]): TipOption[] {
  const valid = [...new Set([0, ...percents.filter((p) => Number.isInteger(p) && p >= 1 && p <= MAX_TIP_PERCENT)])].sort((a, b) => a - b);
  return valid.map((percent) => ({ percent, amount: tipFor(subtotal, percent) }));
}
