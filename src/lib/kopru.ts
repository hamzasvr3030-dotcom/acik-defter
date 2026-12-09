// Köprü eşitlemesinin saf mantığı (ağ yok; test edilebilir):
// yerel kayıt ↔ sunucu satırı dönüşümü ve "son düzenlenen kazanır" birleştirmesi.
//  - defter/items: tek seferlik gün kayıtları (Rota'dan ve telefon takviminden alınanlar hariç; tekrarlar gönderilmez)
//  - defter/deadlines: teslimler

import { ISODate, isValidISO } from './dates';
import { Deadline, Entry, Store, newId } from './model';

export type Row = Record<string, unknown> & { id: string; updated: number; deleted?: number };

const TIME = /^(\d{1,2})[:.](\d{2})\s+/;

/** Yerel kaydın sunucuya gidebilir olup olmadığı. */
export function syncableEntry(e: Entry): boolean {
  return !e.sourceId?.startsWith('rota:') && !e.sourceId?.startsWith('cal') && e.text.trim().length > 0;
}

function leadTime(text: string): string | null {
  const m = TIME.exec(text.trim());
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : null;
}

export function entryRow(e: Entry): Row {
  return {
    id: e.id, created: e.createdAt, updated: e.updatedAt, date: e.date, time: leadTime(e.text), text: e.text,
    is_task: e.isTask ? 1 : 0, done: e.done ? 1 : 0, category: e.categoryId ?? '', source: 'defter',
  };
}

/** Teslimlerde düzenleme zamanı tutulmadığı için içerik imzası değişince "şimdi" verilir. */
export function deadlineSig(d: Deadline): string {
  return [d.course, d.title, d.kind, d.due, d.time ?? '', d.done ? 1 : 0].join('|');
}

export function deadlineRow(d: Deadline, updated: number): Row {
  return { id: d.id, created: updated, updated, course: d.course, title: d.title, kind: d.kind, due: d.due, time: d.time, done: d.done ? 1 : 0, source: 'defter' };
}

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));

/** Sunucudan gelen metni yerel biçime çevirir: saat varsa metnin başına (bir kez) yazılır. */
export function composeText(text: string, time: string | null): string {
  const t = text.trim();
  if (!time) return t;
  const lt = leadTime(t);
  if (lt === time) return t;
  return `${time} ${lt ? t.replace(TIME, '') : t}`;
}

export interface ApplyResult {
  store: Store;
  /** Bildirimi kurulacak (ya da iptal edilecek) kayıtlar */
  schedule: Entry[];
  cancel: (string | null)[];
}

export function applyItems(s: Store, rows: Row[], now = Date.now()): ApplyResult {
  let entries = s.entries;
  const schedule: Entry[] = [];
  const cancel: (string | null)[] = [];
  for (const r of rows) {
    const cur = entries.find((e) => e.id === r.id);
    const up = Number(r.updated);
    if (r.deleted) {
      if (cur && syncableEntry(cur) && cur.updatedAt <= up) { entries = entries.filter((e) => e.id !== r.id); cancel.push(cur.notificationId); }
      continue;
    }
    if (cur && (!syncableEntry(cur) || cur.updatedAt >= up)) continue;
    const date = str(r.date);
    if (!isValidISO(date)) continue;
    const time = typeof r.time === 'string' && /^\d{2}:\d{2}$/.test(r.time) ? r.time : null;
    const text = composeText(str(r.text), time);
    if (!text) continue;
    const base: Entry = cur ?? {
      id: r.id, date: date as ISODate, order: 0, text, isTask: false, done: false, reminderAt: null, notificationId: null,
      createdAt: Number(r.created) || up, updatedAt: up,
    };
    const next: Entry = {
      ...base, date: date as ISODate, text, isTask: Number(r.is_task) === 1, done: Number(r.done) === 1,
      ...(str(r.category) ? { categoryId: str(r.category) } : {}), updatedAt: up,
    };
    // Claude'un eklediği saatli, gelecekteki kayda o saatte hatırlatma
    if (!cur && time && !next.done && Date.parse(`${date}T${time}:00`) > now) { next.reminderAt = time; schedule.push(next); }
    if (cur && cur.reminderAt && (cur.date !== next.date || leadTime(cur.text) !== time)) { cancel.push(cur.notificationId); next.notificationId = null; next.reminderAt = time; if (time) schedule.push(next); }
    entries = cur ? entries.map((e) => (e.id === r.id ? next : e)) : [...entries, next];
  }
  return { store: entries === s.entries ? s : { ...s, entries }, schedule, cancel };
}

export function applyDeadlines(s: Store, rows: Row[], stampOf: (id: string) => number): ApplyResult {
  let list = s.deadlines;
  const cancel: (string | null)[] = [];
  for (const r of rows) {
    const cur = list.find((d) => d.id === r.id);
    const up = Number(r.updated);
    if (r.deleted) {
      if (cur && stampOf(cur.id) <= up) { list = list.filter((d) => d.id !== r.id); cancel.push(cur.notifId); }
      continue;
    }
    if (cur && stampOf(cur.id) >= up) continue;
    const due = str(r.due);
    if (!isValidISO(due) || !str(r.title)) continue;
    const kinds: Deadline['kind'][] = ['ödev', 'proje', 'rapor', 'sınav', 'quiz'];
    const kind = (kinds as string[]).includes(str(r.kind)) ? (str(r.kind) as Deadline['kind']) : 'ödev';
    const next: Deadline = {
      id: r.id, course: str(r.course), title: str(r.title), kind, due: due as ISODate,
      time: typeof r.time === 'string' && /^\d{2}:\d{2}$/.test(r.time) ? r.time : null, done: Number(r.done) === 1, notifId: cur?.notifId ?? null,
    };
    list = cur ? list.map((d) => (d.id === r.id ? next : d)) : [...list, next];
  }
  return { store: list === s.deadlines ? s : { ...s, deadlines: list }, schedule: [], cancel };
}

export { newId };
