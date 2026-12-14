/** Minúsculas, sin tildes, espacios colapsados: para claves y búsqueda. */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Texto libre seguro para el mensaje: sin saltos de línea ni marcas de formato de WhatsApp. */
export function sanitizeFreeText(text: string): string {
  return text
    .normalize('NFC')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[*_~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
