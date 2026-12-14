export type TableRange = { readonly min: number; readonly max: number };

/** Número de mesa válido (entero dentro del rango) o null. */
export function parseTable(raw: string | null | undefined, range: TableRange): number | null {
  if (raw == null) return null;
  const s = raw.trim();
  if (!/^\d{1,3}$/.test(s)) return null;
  const n = Number(s);
  return n >= range.min && n <= range.max ? n : null;
}
