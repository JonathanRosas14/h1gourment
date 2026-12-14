/** `?mesa=N` (texto crudo; se valida en el dominio) y `?demo=cerrado` (fuerza el estado cerrado en la demostración). */
export function readUrlParams(search: string): { mesa: string | null; forceClosed: boolean } {
  const p = new URLSearchParams(search);
  return { mesa: p.get('mesa'), forceClosed: p.get('demo') === 'cerrado' };
}
