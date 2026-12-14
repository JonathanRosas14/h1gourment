export type Cop = number;

export function isCop(value: unknown): value is Cop {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

export function formatCop(value: Cop): string {
  if (!isCop(value)) throw new RangeError(`COP inválido: ${String(value)}`);
  return '$' + String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
