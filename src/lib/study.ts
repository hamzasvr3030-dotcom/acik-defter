// Çalışma blokları ekosistemle: Seyir'e plan (otomatik odak), Rota/Seyir odak oturumlarından
// "yapıldı" işareti, final haftası modu (Nüsha sınavlarına göre) ve haftalık ders ders özet.

import { ISODate, addDays, parts, weekDates } from './dates';
import { Store, newId, occursOn } from './model';
import { sameCourse } from './school';

const STUDY = /^(\d{2}):(\d{2})\s+📚\s+(.+?)\s+\(–(\d{2}):(\d{2})\)\s*$/;

export interface Block {
  kind: 'rec' | 'entry'; id: string; date: ISODate;
  start: number; end: number;   // epoch ms
  title: string;                // "Çalışma: Alttan · Dinamik"
  course: string;               // "Dinamik"
  done: boolean;
}

export function toMs(date: ISODate, h: number, m: number): number {
  const p = parts(date);
  return new Date(p.y, p.m - 1, p.d, h, m).getTime();
}

export function courseOf(title: string): string {
  return title.replace(/^(Çalışma|Final hazırlık):\s*/, '').replace(/^Alttan · /, '').replace(/\s+(final|vize|bütünleme|büt|sınav)$/i, '').trim();
}

function parse(text: string, date: ISODate) {
  const m = STUDY.exec(text);
  if (!m) return null;
  return { start: toMs(date, +m[1], +m[2]), end: toMs(date, +m[4], +m[5]), title: m[3] };
}

/** [from, to] arasındaki bütün çalışma blokları (tekrarlar + final girdileri). */
export function blocks(s: Store, from: ISODate, to: ISODate): Block[] {
  const out: Block[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    for (const r of s.recurrences) {
      if (!r.text.includes('📚') || !occursOn(r, d)) continue;
      const p = parse(r.text, d);
      if (p) out.push({ kind: 'rec', id: r.id, date: d, ...p, course: courseOf(p.title), done: r.doneDates.includes(d) });
    }
    for (const e of s.entries) {
      if (e.date !== d || !e.text.includes('📚')) continue;
      const p = parse(e.text, d);
      if (p) out.push({ kind: 'entry', id: e.id, date: d, ...p, course: courseOf(p.title), done: e.done });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

export interface Session { start: number; minutes: number; course?: string }

/** Bloğun en az yarısını kaplayan bir odak oturumu varsa blok yapılmış sayılır. */
export function markDone(s: Store, list: Block[], sessions: Session[]): { store: Store; n: number } {
  let n = 0;
  const hit = (b: Block) => sessions.some((x) => {
    if (x.course && !sameCourse(b.course, x.course)) return false;
    const a = Math.max(b.start, x.start), e = Math.min(b.end, x.start + x.minutes * 60_000);
    return e - a >= (b.end - b.start) / 2;
  });
  const recDone = new Map<string, ISODate[]>();
  const entDone = new Set<string>();
  for (const b of list) {
    if (b.done || b.start > Date.now() || !hit(b)) continue;
    if (b.kind === 'rec') recDone.set(b.id, [...(recDone.get(b.id) ?? []), b.date]); else entDone.add(b.id);
    n++;
  }
  if (!n) return { store: s, n };
  return {
    n,
    store: {
      ...s,
      recurrences: s.recurrences.map((r) => (recDone.has(r.id) ? { ...r, doneDates: [...r.doneDates, ...recDone.get(r.id)!] } : r)),
      entries: s.entries.map((e) => (entDone.has(e.id) ? { ...e, done: true, updatedAt: Date.now() } : e)),
    },
  };
}

export interface Exam { name: string; date: ISODate }

/**
 * Final haftası modu: sınava 10 gün kala, o günkü çalışma blokları en yakın sınavın dersine döner.
 * Tekrar o gün atlanır, yerine "📚 Final hazırlık: <ders>" görevi yazılır (bir kez; sourceId ile).
 */
export function applyFinals(s0: Store, exams: Exam[], today: ISODate, days = 10): { store: Store; n: number } {
  const ex = exams.filter((e) => e.date >= today).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!ex.length) return { store: s0, n: 0 };
  let s = s0, n = 0;
  const last = ex[ex.length - 1].date;
  for (let d = today; d <= last; d = addDays(d, 1)) {
    const target = ex.find((e) => e.date > d && e.date <= addDays(d, days)) ?? ex.find((e) => e.date === d);
    if (!target) continue;
    for (const r of s.recurrences) {
      if (!r.text.includes('📚 Çalışma') || !occursOn(r, d)) continue;
      const m = STUDY.exec(r.text);
      if (!m) continue;
      const sid = `final:${r.id}:${d}`;
      if (s.entries.some((e) => e.sourceId === sid)) continue;
      const text = `${m[1]}:${m[2]} 📚 Final hazırlık: ${target.name} (–${m[4]}:${m[5]})`;
      const id = newId(), now = Date.now();
      s = {
        ...s,
        recurrences: s.recurrences.map((x) => (x.id === r.id ? { ...x, skipped: [...x.skipped, d] } : x)),
        entries: [...s.entries, {
          id, date: d, order: 0, text, isTask: true, done: false, reminderAt: null, notificationId: null,
          sourceId: sid, categoryId: r.categoryId, createdAt: now, updatedAt: now,
        }],
      };
      n++;
    }
  }
  return { store: s, n };
}

export interface CourseStat { course: string; done: number; total: number; minutes: number }

/** Haftanın ders ders çalışma özeti (yapılan / planlanan blok, yapılan dakika). */
export function weekStats(s: Store, anyDay: ISODate, firstDay: number): { list: CourseStat[]; done: number; total: number; minutes: number } {
  const ds = weekDates(anyDay, firstDay);
  const bl = blocks(s, ds[0], ds[ds.length - 1]);
  const m = new Map<string, CourseStat>();
  for (const b of bl) {
    const c = m.get(b.course) ?? { course: b.course, done: 0, total: 0, minutes: 0 };
    c.total++;
    if (b.done) { c.done++; c.minutes += Math.round((b.end - b.start) / 60_000); }
    m.set(b.course, c);
  }
  const list = [...m.values()].sort((a, b) => b.total - a.total || a.course.localeCompare(b.course, 'tr'));
  return { list, done: bl.filter((b) => b.done).length, total: bl.length, minutes: list.reduce((a, c) => a + c.minutes, 0) };
}

/** Günün çalışma özeti (İz'e gider): yapılan bloklar ders ders + yaklaşan teslimler. Boşsa ''. */
export function studySummary(s: Store, day: ISODate): string {
  const done = blocks(s, day, day).filter((b) => b.done);
  const by = new Map<string, number>();
  for (const b of done) by.set(b.course, (by.get(b.course) ?? 0) + Math.round((b.end - b.start) / 60_000));
  const lines: string[] = [];
  if (by.size) {
    const tot = [...by.values()].reduce((a, b) => a + b, 0);
    lines.push(`${[...by.entries()].map(([c, m]) => `${c} ${m} dk`).join(' · ')} (toplam ${Math.floor(tot / 60)} sa ${tot % 60} dk)`);
  }
  const plan = blocks(s, day, day).length;
  if (plan > done.length) lines.push(`Planlanan ${plan} bloktan ${done.length} tanesi yapıldı.`);
  const soon = s.deadlines.filter((d) => !d.done && d.due > day && d.due <= addDays(day, 3)).sort((a, b) => a.due.localeCompare(b.due));
  if (soon.length) lines.push('Yaklaşan: ' + soon.map((d) => `${d.course ? d.course + ' ' : ''}${d.title} (${d.due.slice(8)}.${d.due.slice(5, 7)})`).join(', '));
  return by.size || soon.length ? lines.join('\n') : '';
}
