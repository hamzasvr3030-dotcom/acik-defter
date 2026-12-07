// Ekosistem: Rota ile görev eşitleme ve Nüsha'dan sınav tarihleri.
// Rota/Nüsha yüklü değilse ya da Açık Defter'e güvenmiyorsa sessizce hata döner.

import { ecoCall, hasApp, IZ, NUSHA, ROTA, SEYIR } from '../../modules/eco/src';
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

export interface RotaTask { id: string; title: string; date: number; time: number; done: boolean; source?: string }

export interface SyncResult { store: Store; imported: number; updated: number; sent: number; error?: string }

export interface Fresh { id: string; date: ISODate; time: string | null; title: string }

/** Rota görevlerini deftere işler (saf). Yeni gelenler `fresh` listesinde döner. */
export function applyRotaTasks(s0: Store, tasks: RotaTask[], now: number) {
  let s = s0, imported = 0, updated = 0;
  const fresh: Fresh[] = [];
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
      if (!t.done) fresh.push({ id, date, time: t.time >= 0 ? hm(t.time) : null, title: t.title });
    }
  }
  return { store: s, imported, updated, fresh };
}

export async function fetchRota(today: ISODate): Promise<{ tasks: RotaTask[]; error?: string }> {
  const from = isoToEpochDay(today) - 7, to = isoToEpochDay(today) + 28;
  const r = await ecoCall(ROTA, 'tasks', `${from},${to}`);
  if (r.error) return { tasks: [], error: r.error };
  return { tasks: JSON.parse(r.json ?? '[]') };
}

/** Defterde elle yazılmış görevleri Rota'ya gönderir; tamamlananları işaretler. */
export async function pushToRota(s: Store, today: ISODate): Promise<number> {
  const from = isoToEpochDay(today) - 7, to = isoToEpochDay(today) + 28;
  const mine = s.entries.filter((e: Entry) => e.isTask && !e.sourceId?.startsWith('rota:') && !e.sourceId?.startsWith('cal')
    && isoToEpochDay(e.date) >= from && isoToEpochDay(e.date) <= to);
  if (!mine.length) return 0;
  const json = JSON.stringify(mine.map((e) => {
    const m = /^([01]\d|2[0-3]):([0-5]\d)\s+(.*)$/.exec(e.text);
    return {
      title: m ? m[3] : e.text, date: isoToEpochDay(e.date), ...(m ? { time: Number(m[1]) * 60 + Number(m[2]) } : {}),
      estMin: 30, tags: ['açık defter'], source: `defter:${e.id}`, done: e.done,
    };
  }));
  const a = await ecoCall(ROTA, 'addTasks', undefined, json);
  await ecoCall(ROTA, 'done', undefined, json);
  return Number(a.count ?? 0);
}

/**
 * İki yönlü eşitleme (geçen haftadan 4 hafta sonrasına):
 *  - Rota'daki görevler deftere "rota:<id>" kaynağıyla gelir; tamamlanma durumu Rota'dan güncellenir.
 *  - Defterde elle yazılmış görevler Rota'ya "defter:<id>" kaynağıyla gider (Rota iki kez eklemez).
 */
export async function syncRota(s0: Store, today: ISODate, now: number): Promise<SyncResult> {
  const f = await fetchRota(today);
  if (f.error) return { store: s0, imported: 0, updated: 0, sent: 0, error: f.error };
  const r = applyRotaTasks(s0, f.tasks, now);
  const sent = await pushToRota(r.store, today);
  return { store: r.store, imported: r.imported, updated: r.updated, sent };
}

export interface NushaExam { name: string; date: ISODate; time: string }

/** Nüsha'daki yaklaşan sınavlar (ders adı · vize/final). */
export async function nushaExams(): Promise<{ exams: NushaExam[]; error?: string }> {
  const r = await ecoCall(NUSHA, 'exams');
  if (r.error) return { exams: [], error: r.error };
  const arr: { name: string; day: number }[] = JSON.parse(r.json ?? '[]');
  return { exams: arr.map((x) => ({ name: x.name, date: epochDayToIso(x.day), time: '09:00' })) };
}

export interface EcoLine { app: 'Rota' | 'Nüsha' | 'İz'; icon: string; text: string }

/** Bugünün ekosistem özeti: Rota'nın günü, Nüsha'nın tekrar/sınavı, İz'in günlüğü. Yüklü olmayan atlanır. */
export async function ecoToday(today: ISODate): Promise<EcoLine[]> {
  const out: EcoLine[] = [];
  const tasks = (async () => {
    if (!hasApp(ROTA)) return;
    const r = await ecoCall(ROTA, 'today');
    if (r.error) return;
    const tot = Number(r.total ?? 0), done = Number(r.done ?? 0), f = Number(r.focus ?? 0);
    out.push({ app: 'Rota', icon: 'navigate-outline', text: `${done}/${tot} görev · ${Number(r.habitsDone ?? 0)}/${Number(r.habitsTotal ?? 0)} alışkanlık${f ? ` · ${f} dk odak` : ''}` });
  })();
  const nusha = (async () => {
    if (!hasApp(NUSHA)) return;
    const r = await ecoCall(NUSHA, 'today');
    if (r.error) return;
    const parts = [`${Number(r.due ?? 0)} kart tekrar`, `${Number(r.minutes ?? 0)} dk okuma`];
    if (r.exam && r.examDay) {
      const days = Number(r.examDay) - isoToEpochDay(today);
      parts.push(`${r.exam} ${days <= 0 ? 'bugün' : days + ' gün sonra'} (%${Number(r.prep ?? 0)} hazır)`);
    }
    out.push({ app: 'Nüsha', icon: 'book-outline', text: parts.join(' · ') });
  })();
  const iz = (async () => {
    if (!hasApp(IZ)) return;
    const r = await ecoCall(IZ, 'today');
    if (r.error) return;
    const wrote = r.wrote === 'true';
    out.push({ app: 'İz', icon: 'journal-outline', text: (wrote ? 'Bugün yazdın' : 'Bugün henüz yazmadın') + (r.mood ? ` · ruh hâli ${r.mood}` : '') + ` · ${Number(r.streak ?? 0)} gün seri` });
  })();
  await Promise.all([tasks, nusha, iz]);
  const order = { Rota: 0, Nüsha: 1, İz: 2 } as const;
  return out.sort((a, b) => order[a.app] - order[b.app]);
}

// ---------------- Çalışma blokları: Seyir ve odak oturumları ----------------

export const seyirReady = () => hasApp(SEYIR);

/** Yaklaşan çalışma bloklarını Seyir'e gönderir (blok başlayınca odak modu kendiliğinden açılır). */
export async function pushPlanToSeyir(list: { start: number; end: number; title: string }[]): Promise<{ count: number; on: boolean; apps: boolean } | null> {
  if (!seyirReady()) return null;
  const r = await ecoCall(SEYIR, 'plan', undefined, JSON.stringify(list));
  if (r.error) return null;
  return { count: Number(r.count ?? 0), on: r.on === 'true', apps: r.apps === 'true' };
}

/** Rota ve Seyir'deki odak oturumları (başlangıç ms, dakika). */
/** İz'e günün çalışma özeti (İz 2.2+). */
export async function pushStudyToIz(epochDay: number, text: string): Promise<boolean> {
  if (!hasApp(IZ)) return false;
  const r = await ecoCall(IZ, 'study', String(epochDay), text).catch(() => ({ error: 'x' } as Record<string, string | null>));
  return !r.error;
}

export async function focusSessions(fromMs: number, toMs: number): Promise<{ start: number; minutes: number; course?: string }[]> {
  const out: { start: number; minutes: number; course?: string }[] = [];
  const get = async (auth: string, key: 'minutes' | 'actual') => {
    if (!hasApp(auth)) return;
    const r = await ecoCall(auth, 'focusLog', `${fromMs},${toMs}`);
    if (r.error) return;
    for (const x of JSON.parse(r.json ?? '[]') as Record<string, number>[]) out.push({ start: Number(x.start), minutes: Number(x[key] ?? 0) });
  };
  // Nüsha: okuma oturumları (ders klasörüyle); yalnızca aynı dersin bloğunu işaretler
  const nusha = async () => {
    if (!hasApp(NUSHA)) return;
    const r = await ecoCall(NUSHA, 'focusLog', `${fromMs},${toMs}`);
    if (r.error) return;
    for (const x of JSON.parse(r.json ?? '[]') as Record<string, unknown>[]) {
      out.push({ start: Number(x.start), minutes: Number(x.minutes ?? 0), course: String(x.course ?? x.title ?? '') || undefined });
    }
  };
  await Promise.all([get(ROTA, 'minutes'), get(SEYIR, 'actual'), nusha().catch(() => {})]);
  return out.filter((x) => x.minutes > 0);
}
