// Türkçe doğal dil girişi: "yarın 15:00 dişçi", "her pazartesi 18:00 spor #kulüp",
// "haftaya cuma sınav 30 dk önce hatırlat". Kurallarla, tamamen cihazda çözülür.

import { ISODate, addDays, dayOfWeek, daysInMonth, parts, toISO } from './dates';
import type { Rule } from './model';

export interface Parsed {
  title: string;
  date: ISODate;
  time: string | null;
  rule: Rule | null;
  /** Hatırlatma: saatten kaç dakika önce; null = hatırlatma yok. */
  remind: number | null;
  category: string | null;
  /** Metinden tarih/saat/tekrar gibi bir şey çözüldü mü. */
  understood: boolean;
}

const MAP: Record<string, string> = { ç: 'c', Ç: 'c', ş: 's', Ş: 's', ğ: 'g', Ğ: 'g', ü: 'u', Ü: 'u', ö: 'o', Ö: 'o', ı: 'i', I: 'i', İ: 'i' };
/** Harf harf ASCII'ye indirger; uzunluk korunur, böylece eşleşmeler asıl metinden silinebilir. */
export function foldKeep(s: string): string {
  let o = '';
  for (const ch of s) {
    const m = MAP[ch];
    o += m ?? (ch.toLowerCase().length === 1 ? ch.toLowerCase() : ch);
  }
  return o;
}

const WEEKDAYS: [string, number][] = [
  ['pazartesi', 1], ['sali', 2], ['carsamba', 3], ['persembe', 4], ['cumartesi', 6], ['cuma', 5], ['pazar', 0],
];
const MONTHS = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];
const WD = '(pazartesi|sali|carsamba|persembe|cumartesi|cuma|pazar)[a-z]*';
const pad = (n: number) => (n < 10 ? '0' + n : '' + n);

/** Verilen günden itibaren (o gün dahil) haftanın istenen gününe denk gelen ilk tarih. */
function nextWeekday(from: ISODate, wd: number, includeToday = true): ISODate {
  let d = from;
  for (let i = 0; i < 8; i++) {
    if (dayOfWeek(d) === wd && (includeToday || i > 0)) return d;
    d = addDays(d, 1);
  }
  return from;
}

export function parseNL(input: string, base: ISODate, today: ISODate): Parsed {
  let text = input;
  let f = foldKeep(text);
  let date: ISODate = base;
  let time: string | null = null;
  let rule: Rule | null = null;
  let remind: number | null = null;
  let category: string | null = null;
  let understood = false;

  /** Eşleşen parçayı metinden çıkarır. */
  const take = (re: RegExp): RegExpExecArray | null => {
    const m = re.exec(f);
    if (!m) return null;
    text = text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length);
    f = f.slice(0, m.index) + ' ' + f.slice(m.index + m[0].length);
    understood = true;
    return m;
  };

  // kategori: #okul
  const cm = /#([^\s#]+)/.exec(text);
  if (cm) {
    category = cm[1];
    text = text.slice(0, cm.index) + ' ' + text.slice(cm.index + cm[0].length);
    f = f.slice(0, cm.index) + ' ' + f.slice(cm.index + cm[0].length);
    understood = true;
  }

  // hatırlatma: "30 dk önce", "1 saat önce", "hatırlat"
  let m = take(/(\d{1,3})\s*(dk|dakika|saat|sa)\s*once(den)?(\s*hatirlat\w*)?/);
  if (m) remind = Number(m[1]) * (m[2].startsWith('s') ? 60 : 1);
  if (take(/\bhatirlat\w*/) && remind === null) remind = 0;

  // tekrar
  if ((m = take(new RegExp('\\bher\\s+' + WD)))) {
    const wd = WEEKDAYS.find(([n]) => m![1] === n)![1];
    rule = 'weekly';
    date = nextWeekday(today, wd);
  } else if (take(/\bher\s+gun\w*/)) rule = 'daily';
  else if (take(/\bher\s+hafta\w*/)) rule = 'weekly';
  else if (take(/\bher\s+ay\b\w*/)) rule = 'monthly';
  else if (take(/\bher\s+yil\w*/)) rule = 'yearly';
  else if (take(/\bhafta\s*ici\s+her\s+gun\w*/)) rule = 'daily';

  // tarih (tekrarın gün adı yoksa)
  if (!(rule === 'weekly' && date !== base)) {
    if (take(/\bbugun\w*/)) date = today;
    else if (take(/\b(obur|ertesi)\s*gun\w*/)) date = addDays(today, 2);
    else if (take(/\byarin\w*/)) date = addDays(today, 1);
    else if ((m = take(/\b(\d{1,2})\s*gun\s*sonra\b/))) date = addDays(today, Number(m[1]));
    else if ((m = take(/\b(\d{1,2})\s*hafta\s*sonra\b/))) date = addDays(today, 7 * Number(m[1]));
    else if ((m = take(new RegExp('\\b(haftaya|gelecek\\s+hafta|onumuzdeki)\\s+' + WD)))) {
      const wd = WEEKDAYS.find(([n]) => m![2] === n)![1];
      // gelecek haftanın (Pazartesi başlangıçlı) o günü
      const mon = nextWeekday(addDays(today, 1), 1);
      date = wd === 0 ? addDays(mon, 6) : addDays(mon, wd - 1);
    } else if (take(/\b(haftaya|gelecek\s+hafta)\b/)) date = addDays(today, 7);
    else if ((m = take(new RegExp('\\b(bu\\s+)?' + WD)))) {
      const wd = WEEKDAYS.find(([n]) => m![2] === n)![1];
      date = nextWeekday(today, wd);
    } else if ((m = take(new RegExp('\\b(\\d{1,2})\\s+(' + MONTHS.join('|') + ')[a-z]*(\\s+(\\d{4}))?')))) {
      const mo = MONTHS.indexOf(m[2]) + 1;
      const t = parts(today);
      let y = m[4] ? Number(m[4]) : t.y;
      const d = Math.min(Number(m[1]), daysInMonth(y, mo));
      let iso = toISO(y, mo, d);
      if (!m[4] && iso < today) { y++; iso = toISO(y, mo, Math.min(Number(m[1]), daysInMonth(y, mo))); }
      date = iso;
    } else if ((m = take(/\b(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?\b(?![:.]\d)/))) {
      const t = parts(today);
      const mo = Number(m[2]);
      if (mo >= 1 && mo <= 12) {
        let y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : t.y;
        let iso = toISO(y, mo, Math.min(Number(m[1]), daysInMonth(y, mo)));
        if (!m[3] && iso < today) { y++; iso = toISO(y, mo, Math.min(Number(m[1]), daysInMonth(y, mo))); }
        date = iso;
      }
    }
  }

  // saat
  if ((m = take(/\b(saat\s*)?([01]?\d|2[0-3])[:.]([0-5]\d)\b('?(de|da|te|ta))?/))) time = `${pad(Number(m[2]))}:${m[3]}`;
  else if ((m = take(/\b(sabah|ogle(den sonra)?|aksam|gece)\s+(saat\s*)?(\d{1,2})\b('?(de|da|te|ta))?/))) {
    let h = Number(m[4]);
    if ((m[1].startsWith('aksam') || m[1].startsWith('ogleden')) && h < 12) h += 12;
    if (m[1] === 'gece' && h < 5) h += 0; else if (m[1] === 'gece' && h < 12) h += 12;
    if (h < 24) time = `${pad(h)}:00`;
  } else if ((m = take(/\bsaat\s*(\d{1,2})\b('?(de|da|te|ta))?/))) {
    const h = Number(m[1]);
    if (h < 24) time = `${pad(h)}:00`;
  } else if ((m = take(/\b(\d{1,2})'?(de|da|te|ta)\b/))) {
    const h = Number(m[1]);
    if (h < 24) time = `${pad(h)}:00`;
  } else if (take(/\bogle(n|yin)?\b/)) time = '12:00';

  if (rule && rule !== 'weekly' && date === base && base < today) date = today;
  const title = text.replace(/\s+/g, ' ').trim().replace(/^[,.\-–]+|[,.\-–]+$/g, '').trim();
  return {
    title: title ? title.charAt(0).toLocaleUpperCase('tr') + title.slice(1) : input.trim(),
    date, time, rule, remind: time ? remind : null, category, understood,
  };
}

/** Saatten dakika çıkarır; gün başına taşarsa 00:00'da kalır. */
export function minusMinutes(time: string, min: number): string {
  const [h, m] = time.split(':').map(Number);
  const t = Math.max(0, h * 60 + m - min);
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}
