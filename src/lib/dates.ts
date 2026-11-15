// Takvim günü hesapları. Günler "YYYY-MM-DD" metni olarak tutulur; saat dilimi
// ve yaz saati değişimi bir kaydı başka güne kaydıramaz.

export type ISODate = string;

const DAY_MS = 86400000;

const pad = (n: number) => (n < 10 ? '0' + n : '' + n);

export function toISO(y: number, m: number, d: number): ISODate {
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function parts(iso: ISODate): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
}

export function isValidISO(iso: unknown): iso is ISODate {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const { y, m, d } = parts(iso);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

/** Günün UTC gece yarısına göre sıra numarası. Yalnızca fark hesabı için. */
function dayNumber(iso: ISODate): number {
  const { y, m, d } = parts(iso);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

function fromDayNumber(n: number): ISODate {
  const dt = new Date(n * DAY_MS);
  return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function addDays(iso: ISODate, n: number): ISODate {
  return fromDayNumber(dayNumber(iso) + n);
}

export function diffDays(a: ISODate, b: ISODate): number {
  return dayNumber(a) - dayNumber(b);
}

/** 0 = Pazar ... 6 = Cumartesi */
export function dayOfWeek(iso: ISODate): number {
  // 1970-01-01 Perşembe (4)
  return (((dayNumber(iso) + 4) % 7) + 7) % 7;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function todayISO(now: Date = new Date()): ISODate {
  return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function weekStart(iso: ISODate, firstDay: number): ISODate {
  const back = (dayOfWeek(iso) - firstDay + 7) % 7;
  return addDays(iso, -back);
}

export function weekDates(iso: ISODate, firstDay: number): ISODate[] {
  const start = weekStart(iso, firstDay);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(start, i));
}

/**
 * Haftalık not anahtarı. Haftanın ilk günü ayarı değişse de aynı haftaya
 * aynı anahtar düşsün diye, haftanın 4. gününü içeren haftanın Pazartesi'si.
 */
export function weekKey(weekStartIso: ISODate): ISODate {
  return weekStart(addDays(weekStartIso, 3), 1);
}

/** Ay ızgarası: 6 satır x 7 gün, komşu ayların günleriyle doldurulmuş. */
export function monthGrid(y: number, m: number, firstDay: number): ISODate[] {
  const start = weekStart(toISO(y, m, 1), firstDay);
  const out: ISODate[] = [];
  for (let i = 0; i < 42; i++) out.push(addDays(start, i));
  return out;
}

export function addMonths(y: number, m: number, n: number): { y: number; m: number } {
  const idx = y * 12 + (m - 1) + n;
  return { y: Math.floor(idx / 12), m: (((idx % 12) + 12) % 12) + 1 };
}

export const MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];
export const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const DAYS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

export function formatLong(iso: ISODate): string {
  const { y, m, d } = parts(iso);
  return `${d} ${MONTHS[m - 1]} ${y}, ${DAYS[dayOfWeek(iso)]}`;
}

export function formatShort(iso: ISODate): string {
  const { m, d } = parts(iso);
  return `${d} ${MONTHS[m - 1]}`;
}

/** Hafta başlığı: "Kasım 2026" veya ay değişiyorsa "Kas – Ara 2026". */
export function weekTitle(dates: ISODate[]): string {
  const a = parts(dates[0]);
  const b = parts(dates[dates.length - 1]);
  if (a.m === b.m && a.y === b.y) return `${MONTHS[a.m - 1]} ${a.y}`;
  const short = (m: number) => MONTHS[m - 1].slice(0, 3);
  if (a.y === b.y) return `${short(a.m)} – ${short(b.m)} ${a.y}`;
  return `${short(a.m)} ${a.y} – ${short(b.m)} ${b.y}`;
}

export function isValidTime(t: unknown): t is string {
  return typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

/** Yerel saatle o günün verilen "HH:mm" anı. */
export function localDateTime(iso: ISODate, time: string): Date {
  const { y, m, d } = parts(iso);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}
