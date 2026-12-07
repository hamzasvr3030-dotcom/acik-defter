// Ekosistem otomatik eşitleme: açılışta, öne gelişte ve açıkken her dakika.
//  - Rota: yeni görev hemen o gün/saate yazılır (saatliyse bildirim + kısa mesaj); defterdeki görevler Rota'ya gider.
//  - Seyir: yaklaşan çalışma blokları gönderilir; blok başlayınca Seyir odak modunu kendisi açar.
//  - Rota/Seyir odak oturumları: bloğun yarısından fazlasında odaklandıysan blok "yapıldı" işaretlenir.
//  - Nüsha: sınava 10 gün kala çalışma blokları o sınavın dersine döner (günde bir kez).

import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { addDays, formatShort, todayISO } from './lib/dates';
import {
  Fresh, applyRotaTasks, fetchRota, focusSessions, nushaExams, nushaReady, pushPlanToSeyir, pushStudyToIz, pushToRota, rotaReady, seyirReady,
} from './lib/ecosync';
import { Store, updateEntry } from './lib/model';
import { applyFinals, blocks, markDone, studySummary } from './lib/study';
import { scheduleReminder } from './notify';

function epochDayOf(d: string): number {
  const [y, m, dd] = d.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, dd) / 86_400_000);
}

export function useRotaAuto(store: Store, update: (fn: (s: Store) => Store) => void): string | null {
  const ref = useRef(store);
  ref.current = store;
  const busy = useRef(false);
  const lastPush = useRef('');
  const lastPlan = useRef('');
  const finalsDay = useRef('');
  const lastIz = useRef('');
  const [msg, setMsg] = useState<string | null>(null);
  const on = store.settings.rotaAuto !== false;

  const show = (m: string) => { setMsg(m); setTimeout(() => setMsg(null), 6000); };

  useEffect(() => {
    const run = async () => {
      if (busy.current) return;
      busy.current = true;
      const today = todayISO();
      try {
        // 1) Rota görevleri
        if (on && rotaReady()) {
          const f = await fetchRota(today);
          if (!f.error) {
            let fresh: Fresh[] = [];
            update((cur) => {
              const r = applyRotaTasks(cur, f.tasks, Date.now());
              fresh = r.fresh;
              return r.imported || r.updated ? r.store : cur;
            });
            for (const x of fresh) {
              if (!x.time) continue;
              const res = await scheduleReminder(x.date, x.time, `Rota: ${x.title}`);
              if (res.ok) update((s) => updateEntry(s, x.id, { reminderAt: x.time, notificationId: res.id }, Date.now()));
            }
            if (fresh.length) {
              const first = fresh[0];
              show(`Rota'dan: ${formatShort(first.date)}${first.time ? ' ' + first.time : ''} — ${first.title}` +
                (fresh.length > 1 ? ` (+${fresh.length - 1})` : '') + ' deftere yazıldı');
            }
            const sig = ref.current.entries.filter((e) => e.isTask && !e.sourceId).map((e) => `${e.id}${e.date}${e.text}${e.done}`).join('|');
            if (sig !== lastPush.current) { lastPush.current = sig; await pushToRota(ref.current, today); }
          }
        }

        // 2) Final haftası modu (günde bir kez)
        if (nushaReady() && finalsDay.current !== today) {
          finalsDay.current = today;
          const r = await nushaExams();
          if (!r.error && r.exams.length) {
            let n = 0;
            update((cur) => { const x = applyFinals(cur, r.exams, today); n = x.n; return x.n ? x.store : cur; });
            if (n) show(`Final modu: ${n} çalışma bloğu yaklaşan sınavlara göre ayarlandı`);
          }
        }

        // 3) Odak oturumları → bloklar "yapıldı"
        if (rotaReady() || seyirReady() || nushaReady()) {
          const from = addDays(today, -14);
          const past = blocks(ref.current, from, today).filter((b) => !b.done && b.start < Date.now());
          if (past.length) {
            const ses = await focusSessions(past[0].start - 3_600_000, Date.now());
            if (ses.length) {
              let n = 0;
              update((cur) => { const x = markDone(cur, blocks(cur, from, today), ses); n = x.n; return x.n ? x.store : cur; });
              if (n) show(`${n} çalışma bloğu odak süreni görünce "yapıldı" işaretlendi ✓`);
            }
          }
        }

        // 4) Akşam 20:00'den sonra İz'e günün çalışma özeti (değiştikçe)
        if (new Date().getHours() >= 20) {
          const text = studySummary(ref.current, today);
          const sig = today + text;
          if (text && sig !== lastIz.current && await pushStudyToIz(epochDayOf(today), text)) lastIz.current = sig;
        }

        // 5) Seyir'e yaklaşan bloklar (değiştiyse)
        if (seyirReady()) {
          const up = blocks(ref.current, today, addDays(today, 14)).filter((b) => b.end > Date.now() && !b.done)
            .map((b) => ({ start: b.start, end: b.end, title: b.title.replace(/^Çalışma: /, '') }));
          const sig = up.map((b) => `${b.start}${b.title}`).join('|');
          if (sig !== lastPlan.current) { const r = await pushPlanToSeyir(up); if (r) lastPlan.current = sig; }
        }
      } catch {
        // bir uygulama yanıt vermezse sessiz geç
      } finally {
        busy.current = false;
      }
    };
    const first = setTimeout(run, 1500);
    const iv = setInterval(() => { if (AppState.currentState === 'active') void run(); }, 60_000);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') void run(); });
    return () => { clearTimeout(first); clearInterval(iv); sub.remove(); };
  }, [on, update]);

  return msg;
}
