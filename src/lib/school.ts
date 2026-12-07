// Okul: teslim takibi, not ortalaması ve takvime aktarma (.ics).

import { ISODate, addDays, diffDays, parts } from './dates';
import { CourseGrade, Deadline, Store, newId, occursOn } from './model';
import { courseKey } from './program';

// ---------------- Not ortalaması ----------------

/** 4'lük sistem (YÖK'te yaygın tablo; üniversiteye göre değişebilir). */
export const LETTERS: [string, number, number][] = [
  ['AA', 90, 4], ['BA', 85, 3.5], ['BB', 80, 3], ['CB', 75, 2.5], ['CC', 70, 2], ['DC', 65, 1.5], ['DD', 60, 1], ['FD', 50, 0.5], ['FF', 0, 0],
];

export function letterOf(avg: number): { letter: string; point: number } {
  const r = LETTERS.find(([, min]) => avg >= min) ?? LETTERS[LETTERS.length - 1];
  return { letter: r[0], point: r[2] };
}

/** Girilen puanlarla ağırlıklı ortalama; known = girilen ağırlık toplamı. */
export function courseAvg(c: CourseGrade): { avg: number | null; known: number; total: number; partial: number } {
  let known = 0, sum = 0;
  const total = c.items.reduce((a, i) => a + i.weight, 0);
  for (const i of c.items) if (i.score !== null && i.score !== undefined) { known += i.weight; sum += i.weight * i.score; }
  return { avg: known === total && total > 0 ? sum / total : null, known, total, partial: sum / 100 };
}

/**
 * Hedefe ulaşmak için kalan kalemlerden (genelde final) alınması gereken en düşük puan.
 * null = zaten kesin (kalan yok); >100 = imkânsız.
 */
export function needFor(c: CourseGrade, target: number, finalMin = 0): number | null {
  const { known, total, partial } = courseAvg(c);
  const rest = total - known;
  if (rest <= 0) return null;
  const need = ((target * total) / 100 - partial) / rest * 100;
  return Math.max(0, Math.ceil(need), finalMin);
}

/** Genel not ortalaması (kredi ağırlıklı); yalnızca bütün notları girilmiş dersler. */
export function gpa(list: CourseGrade[]): { gpa: number | null; credits: number } {
  let cr = 0, pts = 0;
  for (const c of list) {
    const a = courseAvg(c).avg;
    if (a === null) continue;
    cr += c.credit; pts += c.credit * letterOf(a).point;
  }
  return { gpa: cr ? pts / cr : null, credits: cr };
}

export function newCourse(name: string, retake = false): CourseGrade {
  return { id: newId(), name, credit: 3, retake, items: [{ name: 'Vize', weight: 40, score: null }, { name: 'Final', weight: 60, score: null }] };
}

// ---------------- Teslimler ----------------

export function upcoming(s: Store, today: ISODate, days = 365): Deadline[] {
  return s.deadlines.filter((d) => !d.done && d.due >= today && d.due <= addDays(today, days))
    .sort((a, b) => (a.due + (a.time ?? '99')).localeCompare(b.due + (b.time ?? '99')));
}

export function leftLabel(due: ISODate, today: ISODate): string {
  const n = diffDays(due, today);
  if (n < 0) return `${-n} gün geçti`;
  if (n === 0) return 'bugün';
  if (n === 1) return 'yarın';
  return `${n} gün`;
}

/** O gün boş bir saat aralığı (dakika): derslere, takıma ve saatli kayıtlara çakışmaz. */
export function freeSlot(s: Store, date: ISODate, len = 75): number | null {
  const busy: [number, number][] = [[12 * 60, 13 * 60], [19 * 60 + 45, 20 * 60 + 15]];
  const add = (text: string) => {
    const m = /^(\d{1,2})[:.](\d{2})/.exec(text.trim());
    if (!m) return;
    const a = +m[1] * 60 + +m[2];
    const e = /\(–(\d{2}):(\d{2})\)/.exec(text);
    busy.push([a, e ? +e[1] * 60 + +e[2] : a + 60]);
  };
  for (const r of s.recurrences) if (occursOn(r, date)) add(r.text);
  for (const e of s.entries) if (e.date === date) add(e.text);
  const now = new Date();
  const todayStart = date === isoOf(now) ? now.getHours() * 60 + now.getMinutes() + 15 : 0;
  for (let t = Math.max(9 * 60, Math.ceil(todayStart / 15) * 15); t + len <= 22 * 60 + 30; t += 15) {
    if (busy.every(([a, b]) => t + len + 10 <= a || t >= b + 10)) return t;
  }
  return null;
}

function isoOf(d: Date): ISODate {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` as ISODate;
}

const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Teslimden önceki ilk boş güne bir çalışma bloğu ekler. */
export function addStudyFor(s: Store, d: Deadline, today: ISODate): { store: Store; date: ISODate; time: string } | null {
  const last = addDays(d.due, d.kind === 'sınav' ? -1 : 0);
  for (let day = today; day <= last; day = addDays(day, 1)) {
    const t = freeSlot(s, day);
    if (t === null) continue;
    const text = `${hm(t)} 📚 Çalışma: ${d.course ? d.course + ' – ' : ''}${d.title} (–${hm(t + 75)})`;
    const now = Date.now();
    const cat = s.categories.find((c) => c.name === 'Çalışma')?.id;
    return {
      date: day, time: hm(t),
      store: { ...s, entries: [...s.entries, { id: newId(), date: day, order: 0, text, isTask: true, done: false, reminderAt: hm(Math.max(0, t - 10)), notificationId: null, sourceId: `dl:${d.id}:${day}`, categoryId: cat, createdAt: now, updatedAt: now }] },
    };
  }
  return null;
}

export function sameCourse(a: string, b: string): boolean {
  const x = courseKey(a), y = courseKey(b);
  // Nüsha'da klasör adı yoksa ("Genel", boş) her bloğa sayılmaz
  if (!x || !y || /^(genel|diger|diğer|kitaplar|indirilenler)$/.test(y)) return false;
  return x === y || x.includes(y) || y.includes(x) || x.split(' ')[0] === y.split(' ')[0];
}

// ---------------- Takvime aktar (.ics) ----------------

const esc = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const dt = (date: ISODate, min: number) => { const p = parts(date); return `${p.y}${String(p.m).padStart(2, '0')}${String(p.d).padStart(2, '0')}T${String(Math.floor(min / 60)).padStart(2, '0')}${String(min % 60).padStart(2, '0')}00`; };
const dOnly = (date: ISODate) => date.replace(/-/g, '');

function timed(text: string): { start: number; end: number; title: string } | null {
  const m = /^(\d{1,2})[:.](\d{2})\s+(.*)$/.exec(text.trim());
  if (!m) return null;
  const start = +m[1] * 60 + +m[2];
  const e = /\s*\(–(\d{2}):(\d{2})\)\s*$/.exec(m[3]);
  return { start, end: e ? +e[1] * 60 + +e[2] : start + 60, title: m[3].replace(/\s*\(–\d{2}:\d{2}\)\s*$/, '').trim() };
}

/** Önümüzdeki [days] gün: saatli tekrarlar ve kayıtlar + teslimler. Google Takvim "İçe aktar" ile açılır. */
export function buildIcs(s: Store, today: ISODate, days = 120): { ics: string; count: number } {
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Acik Defter//TR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Açık Defter'];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  let n = 0;
  const ev = (uid: string, lines: string[]) => { out.push('BEGIN:VEVENT', `UID:${uid}@acikdefter`, `DTSTAMP:${stamp}`, ...lines, 'END:VEVENT'); n++; };
  for (let d = today; d <= addDays(today, days); d = addDays(d, 1)) {
    for (const r of s.recurrences) {
      if (!occursOn(r, d)) continue;
      const t = timed(r.text); if (!t) continue;
      ev(`${r.id}-${d}`, [`DTSTART:${dt(d, t.start)}`, `DTEND:${dt(d, Math.max(t.end, t.start + 15))}`, `SUMMARY:${esc(t.title)}`]);
    }
    for (const e of s.entries) {
      if (e.date !== d) continue;
      const t = timed(e.text); if (!t) continue;
      ev(`${e.id}`, [`DTSTART:${dt(d, t.start)}`, `DTEND:${dt(d, Math.max(t.end, t.start + 15))}`, `SUMMARY:${esc(t.title)}`]);
    }
  }
  for (const x of s.deadlines) {
    if (x.done || x.due < today) continue;
    const title = `${x.kind === 'sınav' ? '📝' : '📌'} ${x.course ? x.course + ': ' : ''}${x.title} (${x.kind})`;
    if (x.time) { const [h, m] = x.time.split(':').map(Number); ev(`dl-${x.id}`, [`DTSTART:${dt(x.due, h * 60 + m)}`, `DTEND:${dt(x.due, h * 60 + m + 60)}`, `SUMMARY:${esc(title)}`]); }
    else ev(`dl-${x.id}`, [`DTSTART;VALUE=DATE:${dOnly(x.due)}`, `DTEND;VALUE=DATE:${dOnly(addDays(x.due, 1))}`, `SUMMARY:${esc(title)}`]);
  }
  out.push('END:VCALENDAR');
  return { ics: out.join('\r\n'), count: n };
}
