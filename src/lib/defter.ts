// Açık Defter 2.0'ın saf işlemleri: öncelikler, değerlendirme, alışkanlık, kategori,
// önemli günler, toplu taşıma, şablonlar. Her işlem yeni bir Store döndürür.

import { ISODate, addDays, dayOfWeek, diffDays, parts, toISO, daysInMonth, weekDates, weekKey } from './dates';
import {
  Category, Habit, Important, Priority, Recurrence, Review, Rule, Sticker, InkStroke, Store,
  addEntry, itemsForDate, newId, occursOn, updateEntry,
} from './model';

export const CAT_COLORS = ['#2f4b8f', '#c2410c', '#3f7d4e', '#8a5a00', '#7b3f9e', '#b03a5b', '#17677f', '#55606e'];

export function setPriorities(s: Store, wk: ISODate, list: Priority[]): Store {
  const priorities = { ...s.priorities };
  const clean = list.map((p) => ({ text: p.text.slice(0, 120), done: p.done })).slice(0, 3);
  if (clean.some((p) => p.text.trim())) priorities[wk] = clean; else delete priorities[wk];
  return { ...s, priorities };
}

export function setReview(s: Store, wk: ISODate, r: Review): Store {
  return { ...s, reviews: { ...s.reviews, [wk]: r } };
}

export function addHabit(s: Store, name: string): Store {
  const n = name.trim();
  if (!n) return s;
  return { ...s, habits: [...s.habits, { id: newId(), name: n.slice(0, 40) }] };
}
export function removeHabit(s: Store, id: string): Store {
  const habitLog = { ...s.habitLog }; delete habitLog[id];
  return { ...s, habits: s.habits.filter((h) => h.id !== id), habitLog };
}
export function toggleHabit(s: Store, id: string, day: ISODate): Store {
  const cur = s.habitLog[id] ?? [];
  return { ...s, habitLog: { ...s.habitLog, [id]: cur.includes(day) ? cur.filter((d) => d !== day) : [...cur, day] } };
}

export function saveCategory(s: Store, c: Category): Store {
  const has = s.categories.some((x) => x.id === c.id);
  return { ...s, categories: has ? s.categories.map((x) => (x.id === c.id ? c : x)) : [...s.categories, c] };
}
export function deleteCategory(s: Store, id: string): Store {
  return {
    ...s,
    categories: s.categories.filter((c) => c.id !== id),
    entries: s.entries.map((e) => (e.categoryId === id ? { ...e, categoryId: undefined } : e)),
    recurrences: s.recurrences.map((r) => (r.categoryId === id ? { ...r, categoryId: undefined } : r)),
  };
}
/** "#okul" gibi bir addan kategori bulur, yoksa yeni renkle oluşturur. */
export function categoryByName(s: Store, name: string): { store: Store; id: string } {
  const f = (x: string) => x.replace(/[İIı]/g, 'i').toLocaleLowerCase('tr');
  const hit = s.categories.find((c) => f(c.name) === f(name));
  if (hit) return { store: s, id: hit.id };
  const c: Category = { id: newId(), name: name.charAt(0).toLocaleUpperCase('tr') + name.slice(1), color: CAT_COLORS[s.categories.length % CAT_COLORS.length] };
  return { store: saveCategory(s, c), id: c.id };
}
export function setItemCategory(s: Store, kind: 'entry' | 'rec', id: string, catId: string | undefined): Store {
  if (kind === 'entry') return updateEntry(s, id, { categoryId: catId }, Date.now());
  return { ...s, recurrences: s.recurrences.map((r) => (r.id === id ? { ...r, categoryId: catId } : r)) };
}
export function catColor(s: Store, id: string | undefined): string | null {
  return id ? s.categories.find((c) => c.id === id)?.color ?? null : null;
}
export function itemCategory(s: Store, kind: 'entry' | 'rec', id: string): string | undefined {
  return kind === 'entry' ? s.entries.find((e) => e.id === id)?.categoryId : s.recurrences.find((r) => r.id === id)?.categoryId;
}

export function addRecurrence(
  s: Store, text: string, rule: Rule, startDate: ISODate,
  extra: Partial<Pick<Recurrence, 'isTask' | 'reminderAt' | 'categoryId' | 'skipped'>> = {},
): Store {
  const r: Recurrence = {
    id: newId(), text: text.trim().slice(0, 500), rule, startDate, isTask: extra.isTask ?? false,
    skipped: extra.skipped ?? [], doneDates: [], reminderAt: extra.reminderAt ?? null,
    ...(extra.categoryId ? { categoryId: extra.categoryId } : {}),
  };
  return { ...s, recurrences: [...s.recurrences, r] };
}

// ---------- Önemli günler ----------

export function saveImportant(s: Store, x: Important): Store {
  const has = s.important.some((i) => i.id === x.id);
  return { ...s, important: has ? s.important.map((i) => (i.id === x.id ? x : i)) : [...s.important, x] };
}
export function deleteImportant(s: Store, id: string): Store {
  return { ...s, important: s.important.filter((i) => i.id !== id) };
}
/** Önemli günün bugünden sonraki (bugün dahil) tarihi; yıllık değilse ve geçtiyse null. */
export function nextImportant(x: Important, today: ISODate): ISODate | null {
  if (!x.yearly) return x.date >= today ? x.date : null;
  const p = parts(x.date), t = parts(today);
  for (const y of [t.y, t.y + 1]) {
    const d = toISO(y, p.m, Math.min(p.d, daysInMonth(y, p.m)));
    if (d >= today) return d;
  }
  return null;
}
export function upcomingImportant(s: Store, today: ISODate): { x: Important; date: ISODate; days: number }[] {
  return s.important
    .map((x) => ({ x, date: nextImportant(x, today) }))
    .filter((v): v is { x: Important; date: ISODate } => v.date !== null)
    .map((v) => ({ ...v, days: diffDays(v.date, today) }))
    .sort((a, b) => a.days - b.days);
}
export function importantOn(s: Store, d: ISODate): Important[] {
  const p = parts(d);
  return s.important.filter((x) => {
    if (x.date === d) return true;
    if (!x.yearly) return false;
    const q = parts(x.date);
    return q.m === p.m && Math.min(q.d, daysInMonth(p.y, p.m)) === p.d && d >= x.date.slice(0, 4) + '-01-01';
  });
}

// ---------- Hafta özeti ve toplu taşıma ----------

export function weekSummary(s: Store, anyDay: ISODate, firstDay: number) {
  const dates = weekDates(anyDay, firstDay);
  const items = dates.flatMap((d) => itemsForDate(s, d));
  const tasks = items.filter((i) => i.isTask);
  const open = s.entries.filter((e) => dates.includes(e.date) && e.isTask && !e.done);
  const pr = s.priorities[weekKey(dates[0])] ?? [];
  return {
    dates, total: items.length, tasks: tasks.length, done: tasks.filter((i) => i.done).length,
    open, priorities: pr.filter((p) => p.text.trim()), prDone: pr.filter((p) => p.text.trim() && p.done).length,
  };
}

/** Bitmeyen görevleri bir hafta sonraya, aynı güne taşır. Taşınan sayısını döner. */
export function carryOver(s: Store, anyDay: ISODate, firstDay: number): { store: Store; moved: number } {
  const dates = new Set(weekDates(anyDay, firstDay));
  let moved = 0;
  const now = Date.now();
  let out = s;
  for (const e of s.entries) {
    if (dates.has(e.date) && e.isTask && !e.done) {
      out = updateEntry(out, e.id, { date: addDays(e.date, 7) }, now);
      moved++;
    }
  }
  return { store: out, moved };
}

// ---------- Şablonlar ----------

export interface Lesson { name: string; weekday: number; time: string; room: string }

/** Ders programı: her ders haftalık tekrar olur; dönem sonunda biter (bitiş sonrası günler atlanır). */
export function applyTimetable(s: Store, lessons: Lesson[], from: ISODate, weeks: number, catId?: string): Store {
  let out = s;
  const end = addDays(from, weeks * 7);
  for (const l of lessons) {
    if (!l.name.trim()) continue;
    let start = from;
    while (dayOfWeek(start) !== l.weekday) start = addDays(start, 1);
    const text = `${l.time} ${l.name.trim()}${l.room.trim() ? ' · ' + l.room.trim() : ''}`;
    // dönem bitince sonraki 2 yılın tekrarları atlanır (tekrar kendiliğinden biter)
    let first = end; while (diffDays(first, start) % 7 !== 0) first = addDays(first, 1);
    const sk: ISODate[] = [];
    for (let d = first; d < addDays(end, 730); d = addDays(d, 7)) sk.push(d);
    out = addRecurrence(out, text, 'weekly', start, { categoryId: catId, skipped: sk });
  }
  return out;
}

/** Tatil haftası: verilen haftadaki bütün haftalık tekrarları o hafta için atlar. */
export function skipWeek(s: Store, anyDay: ISODate, firstDay: number, onlyCat?: string): { store: Store; n: number } {
  const dates = weekDates(anyDay, firstDay);
  let n = 0;
  const recurrences = s.recurrences.map((r) => {
    if (r.rule !== 'weekly' || (onlyCat && r.categoryId !== onlyCat)) return r;
    const add = dates.filter((d) => occursOn(r, d));
    if (!add.length) return r;
    n += add.length;
    return { ...r, skipped: [...r.skipped, ...add] };
  });
  return { store: { ...s, recurrences }, n };
}

export interface Exam { name: string; date: ISODate; time: string }

/** Sınav haftası: sınavları ve öncesindeki çalışma bloklarını tek seferde yerleştirir. */
export function applyExamWeek(s: Store, exams: Exam[], studyDays: number, studyTime: string, catId?: string): { store: Store; n: number } {
  let out = s;
  let n = 0;
  const now = Date.now();
  for (const ex of exams) {
    if (!ex.name.trim()) continue;
    const id = newId();
    out = addEntry(out, ex.date, `${ex.time} ${ex.name.trim()} sınavı`, now + n, id, { isTask: false });
    if (catId) out = updateEntry(out, id, { categoryId: catId }, now);
    n++;
    for (let k = 1; k <= studyDays; k++) {
      const sid = newId();
      out = addEntry(out, addDays(ex.date, -k), `${studyTime} Çalış: ${ex.name.trim()} (${k}. gün kala)`, now + n, sid, { isTask: true });
      if (catId) out = updateEntry(out, sid, { categoryId: catId }, now);
      n++;
    }
  }
  return { store: out, n };
}

// ---------- Çıkartma ve el yazısı ----------

export const STICKERS = ['🌿', '🌸', '☕', '📚', '⭐', '🎓', '🎉', '💡', '🔥', '❤️', '🌙', '☀️', '🍀', '✏️', '📌', '🎧', '🏃', '🧠', '✅', '😊', '🥳', '🌈', '🍂', '❄️'];
export const WASHI = ['#e8b4a0', '#a9c4e8', '#bcd9a7', '#f2d68a', '#d7b8e8', '#f0a8b8', '#9fd6cf', '#d9c9a3'];

export function addSticker(s: Store, wk: ISODate, kind: Sticker['kind'], value: string): Store {
  const list = s.stickers[wk] ?? [];
  const st: Sticker = { id: newId(), kind, value, x: 0.35 + Math.random() * 0.3, y: 0.3 + Math.random() * 0.3, rot: kind === 'washi' ? -8 + Math.random() * 16 : 0 };
  return { ...s, stickers: { ...s.stickers, [wk]: [...list, st] } };
}
export function updateSticker(s: Store, wk: ISODate, id: string, patch: Partial<Sticker>): Store {
  return { ...s, stickers: { ...s.stickers, [wk]: (s.stickers[wk] ?? []).map((x) => (x.id === id ? { ...x, ...patch } : x)) } };
}
export function removeSticker(s: Store, wk: ISODate, id: string): Store {
  return { ...s, stickers: { ...s.stickers, [wk]: (s.stickers[wk] ?? []).filter((x) => x.id !== id) } };
}
export function addInk(s: Store, wk: ISODate, stroke: InkStroke): Store {
  return { ...s, ink: { ...s.ink, [wk]: [...(s.ink[wk] ?? []), stroke] } };
}
export function undoInk(s: Store, wk: ISODate): Store {
  return { ...s, ink: { ...s.ink, [wk]: (s.ink[wk] ?? []).slice(0, -1) } };
}

export function monthKey(y: number, m: number) { return `${y}-${m < 10 ? '0' + m : m}`; }

export const QUOTES = [
  'Küçük adımlar da yoldur.', 'Bugün, dün planladığın yarındır.', 'Az ama her gün.', 'Önce en zor iş.',
  'Defter açık, akıl rahat.', 'Yavaş git, ama dur.', 'Bitmiş, mükemmelden iyidir.', 'Dinlenmek de plana dahil.',
  'Bir sayfa, bir gün.', 'Merak et, yaz, yap.', 'Kendine nazik ol.', 'Yeni ay, temiz sayfa.',
];
