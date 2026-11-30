// Ekosistem: Rota ile görev eşitleme ve Nüsha'dan sınav tarihleri.
// Rota/Nüsha yüklü değilse ya da Açık Defter'e güvenmiyorsa sessizce hata döner.

import { ecoCall, hasApp, NUSHA, ROTA } from '../../modules/eco/src';
import { ISODate } from './dates';
import { Entry, Store, addEntry, newId } from './model';

export const rotaReady = () => hasApp(ROTA);
export const nushaReady = () => hasApp(NUSHA);

const DAY = 86400000;
export function isoToEpochDay(iso: ISODate): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}
export function epochDayToIso(n: number): ISODate {
  const dt = new Date(n * DAY);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${p(dt.getUTCMonth() + 1)}-${p(dt.getUTCDate())}` as ISODate;
}
const hm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

interface RotaTask { id: string; title: string; date: number; time: number; done: boolean; source?: string }

export interface SyncResult { store: Store; imported: number; updated: number; sent: number; error?: string }

/**
 * İki yönlü eşitleme (geçen haftadan 4 hafta sonrasına):
 *  - Rota'daki görevler deftere "rota:<id>" kaynağıyla gelir; tamamlanma durumu Rota'dan güncellenir.
 *  - Defterde elle yazılmış görevler Rota'ya "defter:<id>" kaynağıyla gider (tekrar gönderilse de Rota iki kez eklemez);
 *    defterde tamamlananlar Rota'da da tamamlanır.
 */
export async function syncRota(s0: Store, today: ISODate, now: number): Promise<SyncResult> {
  const from = isoToEpochDay(today) - 7, to = isoToEpochDay(today) + 28;
  const r = await ecoCall(ROTA, 'tasks', `${from},${to}`);
  if (r.error) return { store: s0, imported: 0, updated: 0, sent: 0, error: r.error };
  const tasks: RotaTask[] = JSON.parse(r.json ?? '[]');
  let s = s0, imported = 0, updated = 0;
  for (const t of tasks) {
    if ((t.source ?? '').startsWith('defter:')) continue;            // defterden gidenler geri gelmesin
    const sid = `rota:${t.id}`;
    const date = epochDayToIso(t.date);
    const text = (t.time >= 0 ? `${hm(t.time)} ` : '') + t.title;
    const ex = s.entries.find((e) => e.sourceId === sid);
    if (ex) {
      if (ex.done !== t.done || ex.date !== date || ex.text !== text) {
        s = { ...s, entries: s.entries.map((e) => (e.id === ex.id ? { ...e, done: t.done, date, text, updatedAt: now } : e)) };
        updated++;
      }
    } else {
      const id = newId();
      s = addEntry(s, date, text, now, id, { isTask: true, done: t.done });
      s = { ...s, entries: s.entries.map((e) => (e.id === id ? { ...e, sourceId: sid } : e)) };
      imported++;
    }
  }
  // Defterden Rota'ya
  const mine = s.entries.filter((e: Entry) => e.isTask && !e.sourceId?.startsWith('rota:') && !e.sourceId?.startsWith('cal')
    && isoToEpochDay(e.date) >= from && isoToEpochDay(e.date) <= to);
  let sent = 0;
  if (mine.length) {
    const json = JSON.stringify(mine.map((e) => {
      const m = /^([01]\d|2[0-3]):([0-5]\d)\s+(.*)$/.exec(e.text);
      return {
        title: m ? m[3] : e.text, date: isoToEpochDay(e.date), ...(m ? { time: Number(m[1]) * 60 + Number(m[2]) } : {}),
        estMin: 30, tags: ['açık defter'], source: `defter:${e.id}`, done: e.done,
      };
    }));
    const a = await ecoCall(ROTA, 'addTasks', undefined, json);
    sent = Number(a.count ?? 0);
    await ecoCall(ROTA, 'done', undefined, json);
  }
  return { store: s, imported, updated, sent };
}

export interface NushaExam { name: string; date: ISODate; time: string }

/** Nüsha'daki yaklaşan sınavlar (ders adı · vize/final). */
export async function nushaExams(): Promise<{ exams: NushaExam[]; error?: string }> {
  const r = await ecoCall(NUSHA, 'exams');
  if (r.error) return { exams: [], error: r.error };
  const arr: { name: string; day: number }[] = JSON.parse(r.json ?? '[]');
  return { exams: arr.map((x) => ({ name: x.name, date: epochDayToIso(x.day), time: '09:00' })) };
}
