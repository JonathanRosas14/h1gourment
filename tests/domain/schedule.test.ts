import { describe, expect, it } from 'vitest';
import { isOpenAt } from '../../src/domain/schedule';

const demo = { timezone: 'America/Bogota', open: '11:00', close: '23:00', days: [0, 1, 2, 3, 4, 5, 6] };
// Bogotá es UTC-5 todo el año (sin horario de verano)
const bog = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 14, h + 5, m));

describe('horario (America/Bogota)', () => {
  it('abierto en horario', () => expect(isOpenAt(demo, bog(15))).toBe(true));
  it('cerrado antes de abrir', () => expect(isOpenAt(demo, bog(10, 59))).toBe(false));
  it('borde: abre a las 11:00 exactas', () => expect(isOpenAt(demo, bog(11, 0))).toBe(true));
  it('borde: 22:59 abierto, 23:00 cerrado', () => {
    expect(isOpenAt(demo, bog(22, 59))).toBe(true);
    expect(isOpenAt(demo, bog(23, 0))).toBe(false);
  });
  it('usa la zona del negocio, no la del dispositivo: 03:00 UTC del 15 = 22:00 en Bogotá', () => {
    expect(isOpenAt(demo, new Date(Date.UTC(2026, 11, 15, 3, 0)))).toBe(true);
    expect(isOpenAt(demo, new Date(Date.UTC(2026, 11, 15, 16, 0)))).toBe(true); // 11:00 Bogotá
    expect(isOpenAt(demo, new Date(Date.UTC(2026, 11, 15, 15, 59)))).toBe(false); // 10:59 Bogotá
  });
  it('respeta los días de la semana', () => {
    const lv = { ...demo, days: [1, 2, 3, 4, 5] };
    expect(isOpenAt(lv, bog(15))).toBe(true); // lunes 14-dic-2026
    expect(isOpenAt(lv, new Date(Date.UTC(2026, 11, 13, 20, 0)))).toBe(false); // domingo 15:00
  });
  it('ventana que cruza medianoche', () => {
    const noche = { ...demo, open: '18:00', close: '02:00' };
    expect(isOpenAt(noche, bog(23))).toBe(true);
    expect(isOpenAt(noche, bog(1))).toBe(true);
    expect(isOpenAt(noche, bog(3))).toBe(false);
    expect(isOpenAt(noche, bog(17, 59))).toBe(false);
  });
});
