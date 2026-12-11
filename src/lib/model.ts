// Veri modeli ve saf işlemler. Her işlem yeni bir Store döndürür.

import {
  ISODate, addDays, daysInMonth, diffDays, isValidISO, isValidTime, parts,
} from './dates';

export type Rule = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type NoteKind = 'note' | 'bulleted' | 'numbered';
export type ThemeMode = 'system' | 'light' | 'dark';

export interface Entry {
  id: string;
  date: ISODate;
  order: number;
  text: string;
  isTask: boolean;
  done: boolean;
  reminderAt: string | null;
  notificationId: string | null;
  /** Telefon takviminden alınan kaydın kaynağı; aynı etkinlik iki kez alınmasın diye. */
  sourceId?: string;
  /** Renkli kategori (Okul, Kişisel…). */
  categoryId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Recurrence {
  id: string;
  text: string;
  rule: Rule;
  startDate: ISODate;
  isTask: boolean;
  skipped: ISODate[];
  doneDates: ISODate[];
  /** Her tekrarda bu saatte bildirim; "HH:mm". */
  reminderAt?: string | null;
  categoryId?: string;
}

export interface Category { id: string; name: string; color: string }
/** Ödev, proje, rapor ya da sınav teslimi. */
export interface Deadline {
  id: string; course: string; title: string; kind: 'ödev' | 'proje' | 'rapor' | 'sınav' | 'quiz';
  due: ISODate; time: string | null; done: boolean; notifId: string | null;
  /** Özel hatırlatma zamanı 'YYYY-AA-GG SS:DD'; yoksa bir gün önce 19:00. */
  remind?: string | null;
}
/** Not ortalaması için ders: değerlendirme kalemleri (ağırlık %, puan). */
export interface GradeItem { name: string; weight: number; score: number | null }
export interface CourseGrade { id: string; name: string; credit: number; items: GradeItem[]; retake: boolean }
export interface Important { id: string; title: string; date: ISODate; yearly: boolean; emoji: string; note: string }
export interface Priority { text: string; done: boolean }
export interface Review { good: string; change: string }
export interface Habit { id: string; name: string }
/** Hafta sayfasındaki çıkartma ya da washi bant; x, y sayfa genişliğine/yüksekliğine oranla 0–1. */
export interface Sticker { id: string; kind: 'emoji' | 'washi'; value: string; x: number; y: number; rot: number }
export interface InkStroke { d: string; color: string; w: number }
export interface MonthCover { uri: string | null; quote: string }

export interface Note {
  id: string;
  title: string;
  body: string;
  kind: NoteKind;
  updatedAt: number;
}

export interface Settings {
  firstDayOfWeek: 0 | 1 | 6;
  theme: ThemeMode;
  designId: string;
  fontId: 'sans' | 'serif' | 'mono';
  fontScale: number;
  pinHash: string | null;
  pinSalt: string | null;
  biometric: boolean;
  /** Saatle başlayan kayıtları gün içinde saate göre dizer. */
  autoTimeSort: boolean;
  lastBackupAt: number | null;
  /** Hafta sayfasının düzeni: 7 gün tek sayfada ya da 2 gün büyük. */
  weekLayout: 'week' | 'twoDay';
  /** Kâğıt dokusu ve tonu. */
  paper: 'lined' | 'dotted' | 'grid' | 'plain';
  paperTone: 'cream' | 'white';
  /** Sayfa çevirme animasyonu yerine düz geçiş. */
  reduceMotion: boolean;
  /** Gün sayfasında saat ızgarası. */
  dayGrid: boolean;
  /** Kayıt metinlerinde defter yazı tipi (Gelasio). */
  handFont: boolean;
  userName: string;
  /** Rota ile açılışta ve her dakika kendiliğinden eşitle. */
  rotaAuto: boolean;
  /** Ders programı planı bir kez kendiliğinden kuruldu mu. */
  programSeeded: boolean;
  /** 2.0 görünümüne bir kez geçildi mi. */
  v2: boolean;
}

export interface Store {
  version: 1;
  entries: Entry[];
  recurrences: Recurrence[];
  notes: Note[];
  weekNotes: Record<ISODate, string>;
  settings: Settings;
  categories: Category[];
  important: Important[];
  /** Hafta anahtarı → 3 öncelik. */
  priorities: Record<ISODate, Priority[]>;
  reviews: Record<ISODate, Review>;
  habits: Habit[];
  /** Alışkanlık → yapılan günler. */
  habitLog: Record<string, ISODate[]>;
  stickers: Record<ISODate, Sticker[]>;
  ink: Record<ISODate, InkStroke[]>;
  /** "YYYY-MM" → ay kapağı. */
  covers: Record<string, MonthCover>;
  deadlines: Deadline[];
  grades: CourseGrade[];
}

export const DEFAULT_SETTINGS: Settings = {
  firstDayOfWeek: 1,
  theme: 'system',
  designId: 'defter',
  fontId: 'sans',
  fontScale: 1,
  pinHash: null,
  pinSalt: null,
  biometric: false,
  autoTimeSort: true,
  lastBackupAt: null,
  weekLayout: 'week',
  paper: 'lined',
  paperTone: 'cream',
  reduceMotion: false,
  dayGrid: false,
  handFont: true,
  userName: '',
  rotaAuto: true,
  programSeeded: false,
  v2: true,
};

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'okul', name: 'Okul', color: '#2f4b8f' },
  { id: 'kisisel', name: 'Kişisel', color: '#c2410c' },
  { id: 'kulup', name: 'Kulüp', color: '#3f7d4e' },
];

export function emptyExtras() {
  return {
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })), important: [] as Important[],
    priorities: {} as Record<ISODate, Priority[]>, reviews: {} as Record<ISODate, Review>,
    habits: [] as Habit[], habitLog: {} as Record<string, ISODate[]>,
    stickers: {} as Record<ISODate, Sticker[]>, ink: {} as Record<ISODate, InkStroke[]>,
    covers: {} as Record<string, MonthCover>,
    deadlines: [] as Deadline[],
    grades: [] as CourseGrade[],
  };
}

export function emptyStore(): Store {
  return {
    version: 1, entries: [], recurrences: [], notes: [], weekNotes: {},
    settings: { ...DEFAULT_SETTINGS },
    ...emptyExtras(),
  };
}

export const RULE_LABEL: Record<Rule, string> = {
  daily: 'Her gün',
  weekly: 'Her hafta',
  monthly: 'Her ay',
  yearly: 'Her yıl',
};

let counter = 0;
export function newId(): string {
  counter = (counter + 1) % 1679616;
  return (
    Date.now().toString(36) +
    counter.toString(36).padStart(4, '0') +
    Math.floor(Math.random() * 1679616).toString(36).padStart(4, '0')
  );
}

// ---------- Tekrarlar ----------

export function occursOn(rec: Recurrence, date: ISODate): boolean {
  if (date < rec.startDate) return false;
  if (rec.skipped.includes(date)) return false;
  const s = parts(rec.startDate);
  const d = parts(date);
  switch (rec.rule) {
    case 'daily':
      return true;
    case 'weekly':
      return diffDays(date, rec.startDate) % 7 === 0;
    case 'monthly':
      // Ayın 31'inde başlayan tekrar, kısa aylarda ayın son gününe düşer.
      return d.d === Math.min(s.d, daysInMonth(d.y, d.m));
    case 'yearly':
      // 29 Şubat tekrarı artık olmayan yıllarda 28 Şubat'a düşer.
      return d.m === s.m && d.d === Math.min(s.d, daysInMonth(d.y, d.m));
  }
}

// ---------- Bir günün satırları ----------

export interface Item {
  key: string;
  kind: 'entry' | 'rec';
  id: string;
  date: ISODate;
  text: string;
  isTask: boolean;
  done: boolean;
  reminderAt: string | null;
  rule: Rule | null;
  categoryId?: string;
}

/**
 * Kaydın gün içindeki saati, dakika olarak: metnin başındaki "9:30" / "09.30"
 * ya da hatırlatıcı saati. Saat yoksa null.
 */
export function timeOf(item: Pick<Item, 'text' | 'reminderAt'>): number | null {
  const m = /^\s*(\d{1,2})[:.](\d{2})(?!\d)/.exec(item.text);
  if (m) {
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h < 24 && min < 60) return h * 60 + min;
  }
  if (item.reminderAt) {
    const [h, min] = item.reminderAt.split(':').map(Number);
    return h * 60 + min;
  }
  return null;
}

/** Saatli kayıtlar saat sırasıyla üstte, saatsizler yazıldıkları sırayla altta. */
export function sortByTime(items: Item[]): Item[] {
  const timed: { item: Item; t: number; i: number }[] = [];
  const rest: Item[] = [];
  items.forEach((item, i) => {
    const t = timeOf(item);
    if (t === null) rest.push(item);
    else timed.push({ item, t, i });
  });
  if (timed.length === 0) return items;
  timed.sort((a, b) => a.t - b.t || a.i - b.i);
  return [...timed.map((x) => x.item), ...rest];
}

export function itemsForDate(store: Store, date: ISODate): Item[] {
  const out = itemsInWrittenOrder(store, date);
  return store.settings.autoTimeSort ? sortByTime(out) : out;
}

function itemsInWrittenOrder(store: Store, date: ISODate): Item[] {
  const out: Item[] = store.entries
    .filter((e) => e.date === date)
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
    .map((e) => ({
      key: 'e:' + e.id, kind: 'entry' as const, id: e.id, date, text: e.text,
      isTask: e.isTask, done: e.done, reminderAt: e.reminderAt, rule: null,
      ...(e.categoryId ? { categoryId: e.categoryId } : {}),
    }));
  for (const r of store.recurrences) {
    if (occursOn(r, date)) {
      out.push({
        key: 'r:' + r.id + ':' + date, kind: 'rec', id: r.id, date, text: r.text,
        isTask: r.isTask, done: r.doneDates.includes(date), reminderAt: r.reminderAt ?? null,
        rule: r.rule,
        ...(r.categoryId ? { categoryId: r.categoryId } : {}),
      });
    }
  }
  return out;
}

/** Ay ızgarasındaki noktalar için: verilen günlerden hangilerinde kayıt var. */
export function datesWithItems(store: Store, dates: ISODate[]): Set<ISODate> {
  const set = new Set<ISODate>();
  const wanted = new Set(dates);
  for (const e of store.entries) if (wanted.has(e.date)) set.add(e.date);
  for (const d of dates) {
    if (set.has(d)) continue;
    if (store.recurrences.some((r) => occursOn(r, d))) set.add(d);
  }
  return set;
}

// ---------- Kayıt işlemleri ----------

function nextOrder(store: Store, date: ISODate): number {
  let max = -1;
  for (const e of store.entries) if (e.date === date && e.order > max) max = e.order;
  return max + 1;
}

export function addEntry(
  store: Store, date: ISODate, text: string, now: number, id: string = newId(),
  extra: Partial<Pick<Entry, 'isTask' | 'done'>> = {},
): Store {
  const clean = text.trim();
  if (!clean) return store;
  const entry: Entry = {
    id, date, order: nextOrder(store, date), text: clean,
    isTask: extra.isTask ?? false, done: extra.done ?? false,
    reminderAt: null, notificationId: null, createdAt: now, updatedAt: now,
  };
  return { ...store, entries: [...store.entries, entry] };
}

export function updateEntry(store: Store, id: string, patch: Partial<Entry>, now: number): Store {
  return {
    ...store,
    entries: store.entries.map((e) => (e.id === id ? { ...e, ...patch, id: e.id, updatedAt: now } : e)),
  };
}

export function deleteEntry(store: Store, id: string): Store {
  return { ...store, entries: store.entries.filter((e) => e.id !== id) };
}

export function moveEntry(store: Store, id: string, date: ISODate, now: number): Store {
  const e = store.entries.find((x) => x.id === id);
  if (!e || e.date === date) return store;
  return updateEntry(store, id, { date, order: nextOrder(store, date) }, now);
}

export function toggleDone(store: Store, item: Item, now: number): Store {
  if (item.kind === 'entry') {
    return updateEntry(store, item.id, { done: !item.done }, now);
  }
  return {
    ...store,
    recurrences: store.recurrences.map((r) => {
      if (r.id !== item.id) return r;
      const has = r.doneDates.includes(item.date);
      return {
        ...r,
        doneDates: has ? r.doneDates.filter((d) => d !== item.date) : [...r.doneDates, item.date],
      };
    }),
  };
}

export function toggleTask(store: Store, item: Item, now: number): Store {
  if (item.kind === 'entry') {
    return updateEntry(store, item.id, { isTask: !item.isTask, done: false }, now);
  }
  return {
    ...store,
    recurrences: store.recurrences.map((r) =>
      r.id === item.id ? { ...r, isTask: !r.isTask, doneDates: [] } : r),
  };
}

export function makeRecurring(store: Store, entryId: string, rule: Rule, id: string = newId()): Store {
  const e = store.entries.find((x) => x.id === entryId);
  if (!e) return store;
  const rec: Recurrence = {
    id, text: e.text, rule, startDate: e.date, isTask: e.isTask,
    skipped: [], doneDates: e.done ? [e.date] : [], reminderAt: e.reminderAt,
  };
  return {
    ...store,
    entries: store.entries.filter((x) => x.id !== entryId),
    recurrences: [...store.recurrences, rec],
  };
}

export function updateRecurrence(store: Store, id: string, patch: Partial<Recurrence>): Store {
  return {
    ...store,
    recurrences: store.recurrences.map((r) => (r.id === id ? { ...r, ...patch, id: r.id } : r)),
  };
}

export function deleteRecurrence(store: Store, id: string): Store {
  return { ...store, recurrences: store.recurrences.filter((r) => r.id !== id) };
}

export function skipOccurrence(store: Store, id: string, date: ISODate): Store {
  return {
    ...store,
    recurrences: store.recurrences.map((r) =>
      r.id === id && !r.skipped.includes(date) ? { ...r, skipped: [...r.skipped, date] } : r),
  };
}

// ---------- Notlar ----------

export function saveNote(store: Store, note: Note): Store {
  const exists = store.notes.some((n) => n.id === note.id);
  return {
    ...store,
    notes: exists ? store.notes.map((n) => (n.id === note.id ? note : n)) : [note, ...store.notes],
  };
}

export function deleteNote(store: Store, id: string): Store {
  return { ...store, notes: store.notes.filter((n) => n.id !== id) };
}

export function setWeekNote(store: Store, key: ISODate, text: string): Store {
  const weekNotes = { ...store.weekNotes };
  if (text.trim()) weekNotes[key] = text;
  else delete weekNotes[key];
  return { ...store, weekNotes };
}

/** Liste notunun gövdesini görüntülenecek satırlara çevirir. */
export function noteLines(note: Pick<Note, 'body' | 'kind'>): string[] {
  const lines = note.body.split('\n');
  if (note.kind === 'note') return lines;
  let n = 0;
  return lines
    .filter((l) => l.trim() !== '')
    .map((l) => (note.kind === 'bulleted' ? `• ${l.trim()}` : `${++n}. ${l.trim()}`));
}

// ---------- Arama ----------

/** Büyük-küçük harf ve Türkçe i/ı/İ/I ayrımı gözetmeyen karşılaştırma biçimi. */
export function fold(s: string): string {
  return s.replace(/[İIı]/g, 'i').toLowerCase();
}

export interface SearchHit {
  key: string;
  type: 'entry' | 'rec' | 'note' | 'weeknote';
  id: string;
  date: ISODate | null;
  text: string;
  label: string;
}

export function search(store: Store, query: string): SearchHit[] {
  const q = fold(query.trim());
  if (!q) return [];
  const hits: SearchHit[] = [];
  for (const e of store.entries) {
    if (fold(e.text).includes(q)) {
      hits.push({ key: 'e:' + e.id, type: 'entry', id: e.id, date: e.date, text: e.text, label: '' });
    }
  }
  hits.sort((a, b) => (a.date! < b.date! ? 1 : a.date! > b.date! ? -1 : 0));
  for (const r of store.recurrences) {
    if (fold(r.text).includes(q)) {
      hits.push({
        key: 'r:' + r.id, type: 'rec', id: r.id, date: r.startDate, text: r.text,
        label: RULE_LABEL[r.rule],
      });
    }
  }
  for (const [k, text] of Object.entries(store.weekNotes)) {
    if (fold(text).includes(q)) {
      hits.push({ key: 'w:' + k, type: 'weeknote', id: k, date: k, text, label: 'Hafta notu' });
    }
  }
  for (const n of store.notes) {
    if (fold(n.title).includes(q) || fold(n.body).includes(q)) {
      hits.push({
        key: 'n:' + n.id, type: 'note', id: n.id, date: null,
        text: n.title || n.body.split('\n')[0] || 'Adsız not', label: 'Not',
      });
    }
  }
  return hits;
}

// ---------- Yedek ----------

export const BACKUP_KIND = 'haftalik-planlayici-yedek';

export function exportBackup(store: Store, now: number): string {
  // Kilit ve bildirim kimlikleri cihaza özgüdür; yedeğe girmez.
  const clean: Store = {
    ...store,
    entries: store.entries.map((e) => ({ ...e, notificationId: null })),
    settings: { ...store.settings, pinHash: null, pinSalt: null, biometric: false },
  };
  return JSON.stringify({ kind: BACKUP_KIND, exportedAt: now, store: clean });
}

const RULES: Rule[] = ['daily', 'weekly', 'monthly', 'yearly'];
const KINDS: NoteKind[] = ['note', 'bulleted', 'numbered'];
const isStr = (v: unknown): v is string => typeof v === 'string';
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Yedek metnini doğrular. Geçersizse hata mesajı döner ve mevcut veriye
 * dokunulmaz. Kilit ayarı yedeğe girmez; mevcut cihazın kilidi korunur.
 */
export function importBackup(
  json: string, current: Store,
): { ok: true; store: Store } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: 'Dosya okunamadı: geçerli bir yedek dosyası değil.' };
  }
  if (!isObj(raw) || raw.kind !== BACKUP_KIND || !isObj(raw.store)) {
    return { ok: false, error: 'Bu dosya bu uygulamanın yedeği değil.' };
  }
  const s = raw.store;
  if (s.version !== 1) {
    return { ok: false, error: 'Yedek daha yeni bir sürümle alınmış; önce uygulamayı güncelleyin.' };
  }
  if (!Array.isArray(s.entries) || !Array.isArray(s.recurrences) || !Array.isArray(s.notes)) {
    return { ok: false, error: 'Yedek dosyası eksik veya bozuk.' };
  }
  const entries: Entry[] = [];
  for (const e of s.entries) {
    if (!isObj(e) || !isStr(e.id) || !isValidISO(e.date) || !isStr(e.text)) {
      return { ok: false, error: 'Yedek dosyasında bozuk bir kayıt var.' };
    }
    entries.push({
      id: e.id, date: e.date, text: e.text,
      order: typeof e.order === 'number' ? e.order : 0,
      isTask: e.isTask === true, done: e.done === true,
      reminderAt: isValidTime(e.reminderAt) ? e.reminderAt : null,
      notificationId: null,
      ...(isStr(e.sourceId) ? { sourceId: e.sourceId } : {}),
      ...(isStr(e.categoryId) ? { categoryId: e.categoryId } : {}),
      createdAt: typeof e.createdAt === 'number' ? e.createdAt : 0,
      updatedAt: typeof e.updatedAt === 'number' ? e.updatedAt : 0,
    });
  }
  const recurrences: Recurrence[] = [];
  for (const r of s.recurrences) {
    if (
      !isObj(r) || !isStr(r.id) || !isStr(r.text) || !isValidISO(r.startDate) ||
      !RULES.includes(r.rule as Rule)
    ) {
      return { ok: false, error: 'Yedek dosyasında bozuk bir tekrar var.' };
    }
    recurrences.push({
      id: r.id, text: r.text, rule: r.rule as Rule, startDate: r.startDate,
      isTask: r.isTask === true,
      skipped: Array.isArray(r.skipped) ? r.skipped.filter(isValidISO) : [],
      doneDates: Array.isArray(r.doneDates) ? r.doneDates.filter(isValidISO) : [],
      reminderAt: isValidTime(r.reminderAt) ? r.reminderAt : null,
      ...(isStr(r.categoryId) ? { categoryId: r.categoryId } : {}),
    });
  }
  const notes: Note[] = [];
  for (const n of s.notes) {
    if (!isObj(n) || !isStr(n.id) || !isStr(n.body)) {
      return { ok: false, error: 'Yedek dosyasında bozuk bir not var.' };
    }
    notes.push({
      id: n.id, title: isStr(n.title) ? n.title : '', body: n.body,
      kind: KINDS.includes(n.kind as NoteKind) ? (n.kind as NoteKind) : 'note',
      updatedAt: typeof n.updatedAt === 'number' ? n.updatedAt : 0,
    });
  }
  const weekNotes: Record<ISODate, string> = {};
  if (isObj(s.weekNotes)) {
    for (const [k, v] of Object.entries(s.weekNotes)) {
      if (isValidISO(k) && isStr(v)) weekNotes[k] = v;
    }
  }
  const inS = isObj(s.settings) ? s.settings : {};
  const cur = current.settings;
  const settings: Settings = {
    firstDayOfWeek: [0, 1, 6].includes(inS.firstDayOfWeek as number)
      ? (inS.firstDayOfWeek as 0 | 1 | 6) : cur.firstDayOfWeek,
    theme: ['system', 'light', 'dark'].includes(inS.theme as string)
      ? (inS.theme as ThemeMode) : cur.theme,
    designId: isStr(inS.designId) ? inS.designId : cur.designId,
    fontId: ['sans', 'serif', 'mono'].includes(inS.fontId as string)
      ? (inS.fontId as Settings['fontId']) : cur.fontId,
    fontScale: typeof inS.fontScale === 'number' && inS.fontScale >= 0.8 && inS.fontScale <= 1.5
      ? inS.fontScale : cur.fontScale,
    pinHash: cur.pinHash, pinSalt: cur.pinSalt, biometric: cur.biometric,
    autoTimeSort: typeof inS.autoTimeSort === 'boolean' ? inS.autoTimeSort : cur.autoTimeSort,
    lastBackupAt: cur.lastBackupAt,
    weekLayout: inS.weekLayout === 'twoDay' ? 'twoDay' : inS.weekLayout === 'week' ? 'week' : cur.weekLayout,
    paper: ['lined', 'dotted', 'grid', 'plain'].includes(inS.paper as string) ? (inS.paper as Settings['paper']) : cur.paper,
    paperTone: inS.paperTone === 'white' ? 'white' : inS.paperTone === 'cream' ? 'cream' : cur.paperTone,
    reduceMotion: typeof inS.reduceMotion === 'boolean' ? inS.reduceMotion : cur.reduceMotion,
    dayGrid: typeof inS.dayGrid === 'boolean' ? inS.dayGrid : cur.dayGrid,
    handFont: typeof inS.handFont === 'boolean' ? inS.handFont : cur.handFont,
    userName: typeof inS.userName === 'string' ? inS.userName.slice(0, 24) : cur.userName,
    rotaAuto: typeof inS.rotaAuto === 'boolean' ? inS.rotaAuto : cur.rotaAuto,
    programSeeded: typeof inS.programSeeded === 'boolean' ? inS.programSeeded : cur.programSeeded,
    v2: true,
  };
  return {
    ok: true,
    store: { version: 1, entries, recurrences, notes, weekNotes, settings, ...importExtras(s) },
  };
}

/** 2.0 alanlarını yedekten okur; bozuk parçalar atlanır, eksikse boş başlar. */
export function importExtras(s: Record<string, unknown>) {
  const base = emptyExtras();
  const arr = <T,>(v: unknown, ok: (x: Record<string, unknown>) => boolean): T[] =>
    Array.isArray(v) ? (v.filter((x) => isObj(x) && ok(x)) as T[]) : [];
  const rec = <T,>(v: unknown, ok: (k: string, x: unknown) => boolean): Record<string, T> => {
    const out: Record<string, T> = {};
    if (isObj(v)) for (const [k, x] of Object.entries(v)) if (ok(k, x)) out[k] = x as T;
    return out;
  };
  return {
    categories: Array.isArray(s.categories)
      ? arr<Category>(s.categories, (x) => isStr(x.id) && isStr(x.name) && isStr(x.color)) : base.categories,
    important: arr<Important>(s.important, (x) => isStr(x.id) && isStr(x.title) && isValidISO(x.date))
      .map((x) => ({ ...x, yearly: x.yearly === true, emoji: isStr(x.emoji) ? x.emoji : '📌', note: isStr(x.note) ? x.note : '' })),
    priorities: rec<Priority[]>(s.priorities, (k, x) => isValidISO(k) && Array.isArray(x)),
    reviews: rec<Review>(s.reviews, (k, x) => isValidISO(k) && isObj(x)),
    habits: arr<Habit>(s.habits, (x) => isStr(x.id) && isStr(x.name)),
    habitLog: rec<ISODate[]>(s.habitLog, (_k, x) => Array.isArray(x)),
    stickers: rec<Sticker[]>(s.stickers, (k, x) => isValidISO(k) && Array.isArray(x)),
    ink: rec<InkStroke[]>(s.ink, (k, x) => isValidISO(k) && Array.isArray(x)),
    // Kapak fotoğrafı cihazdaki dosyadır; yedekte yalnızca söz taşınır.
    covers: rec<MonthCover>(s.covers, (k, x) => /^\d{4}-\d{2}$/.test(k) && isObj(x)),
    deadlines: arr<Deadline>(s.deadlines, (x) => isStr(x.id) && isStr(x.title) && isValidISO(x.due))
      .map((x) => ({ ...x, course: isStr(x.course) ? x.course : '', time: isStr(x.time) ? x.time : null, done: x.done === true, notifId: null, remind: isStr(x.remind) ? x.remind : null })),
    grades: arr<CourseGrade>(s.grades, (x) => isStr(x.id) && isStr(x.name) && Array.isArray(x.items)),
  };
}

// ---------- CSV ----------

function csvCell(v: string): string {
  // Elektronik tabloda formül olarak çalışmasın diye = + - @ ile başlayan hücreye ' eklenir.
  const safe = /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
  return /[",\n\r;]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
}

export function toCSV(store: Store): string {
  const rows: string[] = ['tarih,metin,görev,tamamlandı,hatırlatıcı,tekrar'];
  const entries = [...store.entries].sort(
    (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.order - b.order));
  for (const e of entries) {
    rows.push([
      e.date, csvCell(e.text), e.isTask ? 'evet' : 'hayır',
      e.isTask ? (e.done ? 'evet' : 'hayır') : '', e.reminderAt ?? '', '',
    ].join(','));
  }
  for (const r of store.recurrences) {
    rows.push([
      r.startDate, csvCell(r.text), r.isTask ? 'evet' : 'hayır', '', '', RULE_LABEL[r.rule],
    ].join(','));
  }
  return '﻿' + rows.join('\r\n') + '\r\n';
}

// ---------- PDF için HTML ----------

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function addDaysRange(from: ISODate, count: number): ISODate[] {
  const out: ISODate[] = [];
  for (let i = 0; i < count; i++) out.push(addDays(from, i));
  return out;
}

// ---------- Tekrar tarihleri ----------

/** from (dahil) gününden başlayarak en fazla `count` tekrar günü, `horizonDays` gün içinde. */
export function nextOccurrences(
  rec: Recurrence, from: ISODate, count: number, horizonDays: number,
): ISODate[] {
  const out: ISODate[] = [];
  let d = from < rec.startDate ? rec.startDate : from;
  const end = addDays(from, horizonDays);
  while (d <= end && out.length < count) {
    if (occursOn(rec, d)) out.push(d);
    d = addDays(d, 1);
  }
  return out;
}

// ---------- Takvimden içe aktarma ----------

export interface CalendarEvent {
  id: string;
  title: string;
  /** Yerel saatle başlangıç. Tüm gün etkinliklerde yalnızca gün kullanılır. */
  start: { date: ISODate; time: string | null };
  /** Tüm gün etkinliklerde son gün (dahil). */
  lastDay: ISODate;
  allDay: boolean;
}

const MAX_DAYS_PER_EVENT = 14;

/**
 * Takvim etkinliklerini kayıt olarak ekler. Saatli etkinlik "HH:mm Başlık" olur.
 * Birden çok gün süren tüm gün etkinlikleri her güne (en çok 14) yazılır.
 * Daha önce alınmış etkinlik (aynı kaynak ve gün) tekrar eklenmez.
 */
export function importCalendarEvents(
  store: Store, events: CalendarEvent[], now: number,
): { store: Store; added: number; skipped: number } {
  const have = new Set(store.entries.map((e) => e.sourceId).filter(Boolean) as string[]);
  let s = store;
  let added = 0;
  let skipped = 0;
  for (const ev of events) {
    const title = ev.title.trim() || 'Adsız etkinlik';
    const days: ISODate[] = [];
    if (ev.allDay) {
      let d = ev.start.date;
      while (d <= ev.lastDay && days.length < MAX_DAYS_PER_EVENT) {
        days.push(d);
        d = addDays(d, 1);
      }
      if (days.length === 0) days.push(ev.start.date);
    } else {
      days.push(ev.start.date);
    }
    for (const day of days) {
      const sourceId = `cal:${ev.id}:${day}`;
      if (have.has(sourceId)) {
        skipped++;
        continue;
      }
      const text = !ev.allDay && ev.start.time ? `${ev.start.time} ${title}` : title;
      const id = newId();
      s = addEntry(s, day, text.slice(0, 500), now + added, id);
      s = { ...s, entries: s.entries.map((e) => (e.id === id ? { ...e, sourceId } : e)) };
      have.add(sourceId);
      added++;
    }
  }
  return { store: s, added, skipped };
}
