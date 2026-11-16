// Telefon takvimi etkinliğini takvim gününe çevirir (saf işlev, testli).

import { toISO } from './dates';
import { CalendarEvent } from './model';

const two = (n: number) => (n < 10 ? '0' + n : '' + n);

function asDate(v: string | Date): Date {
  return v instanceof Date ? v : new Date(v);
}

/** Cihazdan gelen etkinliği takvim gününe çevirir. Tüm gün etkinlikler UTC gece yarısında saklanır. */
export function toCalendarEvent(e: {
  id: string; title: string; startDate: string | Date; endDate: string | Date; allDay: boolean;
}): CalendarEvent {
  const s = asDate(e.startDate);
  const en = asDate(e.endDate);
  if (e.allDay) {
    const start = toISO(s.getUTCFullYear(), s.getUTCMonth() + 1, s.getUTCDate());
    const endIncl = new Date(Math.max(s.getTime(), en.getTime() - 1));
    const last = toISO(endIncl.getUTCFullYear(), endIncl.getUTCMonth() + 1, endIncl.getUTCDate());
    return { id: e.id, title: e.title ?? '', start: { date: start, time: null }, lastDay: last, allDay: true };
  }
  const date = toISO(s.getFullYear(), s.getMonth() + 1, s.getDate());
  return {
    id: e.id, title: e.title ?? '',
    start: { date, time: `${two(s.getHours())}:${two(s.getMinutes())}` },
    lastDay: date, allDay: false,
  };
}
