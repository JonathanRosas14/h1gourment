// Glifo por categoría (símbolos del sprite en index.html). Los 7 dibujados se reparten; el resto reutiliza "plate".
const GLYPH: Record<string, string> = {
  entradas: 'fries',
  hamburguesas: 'burger',
  perros: 'dog',
  sandwiches: 'burger',
  colitas: 'dog',
  alas: 'wing',
  salchipapas: 'fries',
  'con-maicitos': 'fries',
  asados: 'flame',
  bebidas: 'cup',
};
export const glyphOf = (categoryId: string): string => GLYPH[categoryId] ?? 'plate';
