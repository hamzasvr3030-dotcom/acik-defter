// Rota ile otomatik eşitleme: açılışta, öne gelişte ve açıkken her dakika.
// Rota'ya yeni eklenen görev hemen o gün ve saate yazılır; saatliyse o saatte bildirim kurulur
// ve ekranda "o tarih o saatte" diyen kısa bir mesaj çıkar.

import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { formatShort, todayISO } from './lib/dates';
import { Fresh, applyRotaTasks, fetchRota, pushToRota, rotaReady } from './lib/ecosync';
import { Store, updateEntry } from './lib/model';
import { scheduleReminder } from './notify';

export function useRotaAuto(store: Store, update: (fn: (s: Store) => Store) => void): string | null {
  const ref = useRef(store);
  ref.current = store;
  const busy = useRef(false);
  const lastPush = useRef('');
  const [msg, setMsg] = useState<string | null>(null);
  const on = store.settings.rotaAuto !== false;

  useEffect(() => {
    if (!on || !rotaReady()) return;
    const run = async () => {
      if (busy.current) return;
      busy.current = true;
      try {
        const today = todayISO();
        const f = await fetchRota(today);
        if (f.error) return;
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
          setMsg(`Rota'dan: ${formatShort(first.date)}${first.time ? ' ' + first.time : ''} — ${first.title}` +
            (fresh.length > 1 ? ` (+${fresh.length - 1})` : '') + ' deftere yazıldı');
          setTimeout(() => setMsg(null), 6000);
        }
        // Defterdeki görevleri Rota'ya yalnızca değiştiyse gönder
        const sig = ref.current.entries.filter((e) => e.isTask && !e.sourceId).map((e) => `${e.id}${e.date}${e.text}${e.done}`).join('|');
        if (sig !== lastPush.current) { lastPush.current = sig; await pushToRota(ref.current, today); }
      } catch {
        // Rota yanıt vermezse sessiz geç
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
