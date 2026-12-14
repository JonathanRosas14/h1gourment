export type Schedule = {
  readonly timezone: string;
  readonly open: string; // "HH:MM", inclusivo
  readonly close: string; // "HH:MM", exclusivo; si es menor que open, la ventana cruza medianoche
  readonly days: readonly number[]; // 0 = domingo … 6 = sábado (día en que ABRE)
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) throw new Error(`Hora inválida: ${hhmm}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

function localParts(timezone: string, at: Date): { day: number; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return { day: WEEKDAYS.indexOf(get('weekday')), minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

export function isOpenAt(schedule: Schedule, at: Date): boolean {
  const { day, minutes } = localParts(schedule.timezone, at);
  const open = toMinutes(schedule.open);
  const close = toMinutes(schedule.close);
  if (open < close) return schedule.days.includes(day) && minutes >= open && minutes < close;
  // cruza medianoche: la parte de madrugada pertenece al día anterior
  if (minutes >= open) return schedule.days.includes(day);
  if (minutes < close) return schedule.days.includes((day + 6) % 7);
  return false;
}
