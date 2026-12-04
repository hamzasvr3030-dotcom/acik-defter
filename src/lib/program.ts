// Yapıştırılan ders programından (not uygulamasından kopyalanan metin) haftalık plan kurar:
// dersler + takım çalışması + boş saatlere yerleşen çalışma blokları (alttan dersler önce).

import { ISODate, addDays, dayOfWeek, diffDays } from './dates';
import { addRecurrence, categoryByName } from './defter';
import { Store } from './model';

/** 1 = Pazartesi … 6 = Cumartesi, 0 = Pazar (dayOfWeek ile aynı). */
export interface Slot { weekday: number; start: number; end: number; title: string }
export interface Parsed { classes: Slot[]; courses: string[]; retake: string[] }

const DAY_WORDS: [RegExp, number][] = [
  [/pazartes/i, 1], [/sal[ıi]/i, 2], [/[çc]ar[şs]amba/i, 3], [/per[şs]embe/i, 4], [/cuma(?!rtesi)/i, 5],
  [/cumartesi/i, 6], [/pazar(?!tesi)/i, 0],
];
const fold = (s: string) => s.replace(/[İIı]/g, 'i').toLocaleLowerCase('tr');
export const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const toMin = (h: string, m: string) => Number(h) * 60 + Number(m);

/** "Akışkanlar Mekaniği-I" ile "Akışkanlar Mekaniği" aynı ders sayılır. */
export function courseKey(name: string): string {
  return fold(name).replace(/[-–\s]+(i{1,3}|[0-9])$/i, '').replace(/[^a-zçğıöşü0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

const setKey = (t: string) => t.split(' + ').map(courseKey).sort().join('|');

export function parseProgram(text: string): Parsed {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const classes: Slot[] = [];
  const retake: string[] = [];
  let day: number | null = null;
  let inRetake = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/alttan/i.test(l) && !/zorunlu/i.test(l)) { inRetake = true; continue; }
    if (inRetake) {
      const m = /^\s*\d+[.)]\s*(.+)$/.exec(l);
      if (m) { retake.push(m[1].trim()); continue; }
      if (!/^\d/.test(l)) inRetake = false;
    }
    // Gün başlığı: emojili ya da düz ("🔴 PAZARTESİ"), saat içermeyen kısa satır
    if (!/\d{1,2}[:.]\d{2}/.test(l) && l.length < 30) {
      const hit = DAY_WORDS.find(([rx]) => rx.test(l));
      if (hit) { day = hit[1]; continue; }
    }
    const t = /(\d{1,2})[:.](\d{2})\s*[–—-]\s*(\d{1,2})[:.](\d{2})\s*(?:→|->|:|-)?\s*(.*)$/.exec(l);
    if (t && day !== null) {
      const title = t[5].trim().replace(/\s+/g, ' ').replace(/\s*\+\s*/g, ' + ');
      if (title) classes.push({ weekday: day, start: toMin(t[1], t[2]), end: toMin(t[3], t[4]), title });
    }
  }
  // Aynı ders arka arkaya ise (13:00–13:50, 14:00–14:50) tek blok
  const merged: Slot[] = [];
  for (const c of [...classes].sort((a, b) => a.weekday - b.weekday || a.start - b.start)) {
    const last = merged[merged.length - 1];
    if (last && last.weekday === c.weekday && setKey(last.title) === setKey(c.title) && c.start - last.end <= 15) last.end = c.end;
    else merged.push({ ...c });
  }
  const seen = new Map<string, string>();
  for (const c of merged) for (const part of c.title.split(' + ')) {
    const k = courseKey(part);
    if (k && !seen.has(k)) seen.set(k, part.trim());
  }
  return { classes: merged, courses: [...seen.values()], retake };
}

/** "Pzt-Cum 18:00-19:45, Cmt 10:00-13:00" → takım çalışması aralıkları. */
export function parseTeam(spec: string): Slot[] {
  const out: Slot[] = [];
  const map: Record<string, number> = { pzt: 1, sal: 2, car: 3, çar: 3, per: 4, cum: 5, cmt: 6, cts: 6, paz: 0 };
  for (const part of spec.split(/[,;]+/)) {
    const m = /([a-zçğıöşü]{3})[a-zçğıöşü]*\s*(?:[-–]\s*([a-zçğıöşü]{3})[a-zçğıöşü]*)?\s+(\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})/i.exec(fold(part));
    if (!m) continue;
    const a = map[m[1]], b = m[2] ? map[m[2]] : a;
    if (a === undefined || b === undefined) continue;
    const s = toMin(m[3], m[4]), e = toMin(m[5], m[6]);
    for (let d = a; ; d = (d + 1) % 7) { out.push({ weekday: d, start: s, end: e, title: 'Takım çalışması' }); if (d === b) break; }
  }
  return out;
}

export interface PlanOptions {
  dayStart: number;   // ör. 09:00
  dayEnd: number;     // ör. 22:30
  block: number;      // çalışma bloğu, dk
  maxPerDay: number;  // günde en çok blok
  sunday: boolean;    // pazar da çalışılsın mı
}
export const DEFAULT_PLAN: PlanOptions = { dayStart: 9 * 60, dayEnd: 22 * 60 + 30, block: 75, maxPerDay: 3, sunday: true };

/** Boş saatlere çalışma blokları: alttan dersler haftada 3, diğerleri ders saatine göre 1–2 blok. */
export function buildStudy(p: Parsed, team: Slot[], o: PlanOptions = DEFAULT_PLAN): Slot[] {
  const retakeKeys = new Set(p.retake.map(courseKey));
  const hours = new Map<string, number>();
  for (const c of p.classes) for (const part of c.title.split(' + ')) {
    const k = courseKey(part); hours.set(k, (hours.get(k) ?? 0) + (c.end - c.start) / 60);
  }
  const name = new Map(p.courses.map((c) => [courseKey(c), c] as const));
  for (const r of p.retake) if (!name.has(courseKey(r))) name.set(courseKey(r), r);
  const need = new Map<string, number>();
  for (const k of name.keys()) need.set(k, retakeKeys.has(k) ? 3 : (hours.get(k) ?? 0) >= 3 ? 2 : 1);
  const classDays = (k: string) => new Set(p.classes.filter((c) => c.title.split(' + ').some((x) => courseKey(x) === k)).map((c) => c.weekday));

  const busy = (wd: number) => [
    ...p.classes.filter((c) => c.weekday === wd), ...team.filter((c) => c.weekday === wd),
    { weekday: wd, start: 12 * 60, end: 13 * 60, title: 'öğle' },           // öğle arası
    { weekday: wd, start: 19 * 60 + 45, end: 20 * 60 + 15, title: 'akşam' }, // akşam yemeği
  ].sort((a, b) => a.start - b.start);

  const blocks: { wd: number; start: number }[] = [];
  for (const wd of [1, 2, 3, 4, 5, 6, 0]) {
    if (wd === 0 && !o.sunday) continue;
    let cur = o.dayStart, n = 0;
    const max = wd === 0 ? 2 : o.maxPerDay;
    const bs = busy(wd);
    while (cur + o.block <= o.dayEnd && n < max) {
      const clash = bs.find((b) => cur < b.end + 10 && cur + o.block > b.start - 10);
      if (clash) { cur = clash.end + 10; continue; }
      blocks.push({ wd, start: cur }); n++; cur += o.block + 15;
    }
  }
  const out: Slot[] = [];
  const usedToday = new Map<number, Set<string>>();
  const got = new Map<string, number>();
  // Haftayı iki tura böl: önce alttan dersler, sonra diğerleri; aynı gün aynı ders iki kez olmasın
  for (const b of blocks) {
    const today = usedToday.get(b.wd) ?? new Set<string>();
    const tomorrow = (b.wd + 1) % 7;
    const pick = [...need.entries()].filter(([k, v]) => v > 0 && !today.has(k))
      .sort((x, y) => {
        const s = (k: string, v: number) => v * 10 + (retakeKeys.has(k) ? 5 : 0) + ((got.get(k) ?? 0) === 0 ? 25 : 0)
          + (classDays(k).has(b.wd) ? 3 : 0) + (classDays(k).has(tomorrow) ? 2 : 0);
        return s(y[0], y[1]) - s(x[0], x[1]);
      })[0];
    if (!pick) continue;
    need.set(pick[0], pick[1] - 1); got.set(pick[0], (got.get(pick[0]) ?? 0) + 1);
    today.add(pick[0]); usedToday.set(b.wd, today);
    const label = (retakeKeys.has(pick[0]) ? 'Alttan · ' : '') + (name.get(pick[0]) ?? pick[0]);
    out.push({ weekday: b.wd, start: b.start, end: b.start + o.block, title: `Çalışma: ${label}` });
  }
  return out;
}

export interface ApplyResult { store: Store; classes: number; team: number; study: number }

/** Dersler `classUntil`'e, takım `teamUntil`'e, çalışma `studyUntil`'e kadar haftalık tekrar eder. */
export function applyProgram(
  s0: Store, from: ISODate, p: Parsed, team: Slot[], study: Slot[],
  until: { classes: ISODate; team: ISODate; study: ISODate }, teamSkip: [ISODate, ISODate][] = [],
): ApplyResult {
  let s = s0;
  const cat = (n: string) => { const r = categoryByName(s, n); s = r.store; return r.id; };
  const cDers = cat('Ders'), cTakim = cat('Takım'), cCalisma = cat('Çalışma');
  const put = (slot: Slot, prefix: string, catId: string, end: ISODate, extraSkip: (d: ISODate) => boolean, task: boolean) => {
    let start = from;
    while (dayOfWeek(start) !== slot.weekday) start = addDays(start, 1);
    if (start > end) return false;
    const skipped: ISODate[] = [];
    for (let d = start; d <= end; d = addDays(d, 7)) if (extraSkip(d)) skipped.push(d);
    let first = end; while (diffDays(first, start) % 7 !== 0 || first <= end) first = addDays(first, 1);
    for (let d = first; d < addDays(end, 730); d = addDays(d, 7)) skipped.push(d);
    s = addRecurrence(s, `${hm(slot.start)} ${prefix}${slot.title} (–${hm(slot.end)})`, 'weekly', start,
      { categoryId: catId, skipped, isTask: task, reminderAt: hm(Math.max(0, slot.start - 10)) });
    return true;
  };
  const inSkip = (d: ISODate) => teamSkip.some(([a, b]) => d >= a && d <= b);
  let classes = 0, nTeam = 0, nStudy = 0;
  for (const c of p.classes) if (put(c, '🎓 ', cDers, until.classes, () => false, false)) classes++;
  for (const t of team) if (put(t, '🤝 ', cTakim, until.team, inSkip, false)) nTeam++;
  for (const x of study) if (put(x, '📚 ', cCalisma, until.study, () => false, true)) nStudy++;
  return { store: s, classes, team: nTeam, study: nStudy };
}
