// Köprü bulut eşitlemesi (ağ ve zamanlama). Mantık: src/lib/kopru.ts
//  - açılışta, öne gelişte, kayıttan birkaç saniye sonra ve "Şimdi eşitle" ile çalışır
//  - internet yoksa sessizce atlar; uygulama eskisi gibi çevrimdışı çalışır
//  - çakışmada son düzenlenen kazanır; silme "deleted" işaretiyle gider
//  - token Android Keystore'da (expo-secure-store)

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { Row, applyDeadlines, applyItems, categoryRow, deadlineRow, deadlineSig, entryRow, gradeRow, recurrenceRow, syncableEntry } from './lib/kopru';
import { addDays } from './lib/dates';
import { APP_VERSION } from './brand';
import { Store } from './lib/model';
import { cancelReminder, scheduleReminder } from './notify';

export const DEFAULT_URL = 'https://kopru.hamzasvr3030.workers.dev';
const KEY = 'kopru.v1';
const TOKEN = 'kopru_token';
const MAX_MASS_DELETE = 10;

interface Persist {
  enabled: boolean; url: string; status: string;
  cur: Record<string, string>; mark: Record<string, number>; known: Record<string, string[]>;
  sig: Record<string, { s: string; at: number }>;
}
const empty = (): Persist => ({ enabled: false, url: DEFAULT_URL, status: '', cur: {}, mark: {}, known: {}, sig: {} });

let P: Persist = empty();
let hasToken = false;
let busy = false;
let loaded = false;
const listeners = new Set<() => void>();
let snap = { enabled: false, url: DEFAULT_URL, status: '', hasToken: false, busy: false };
function emit() { snap = { enabled: P.enabled, url: P.url, status: P.status, hasToken, busy }; listeners.forEach((l) => l()); }
const save = () => AsyncStorage.setItem(KEY, JSON.stringify(P)).catch(() => {});

async function load() {
  if (loaded) return;
  loaded = true;
  try { const raw = await AsyncStorage.getItem(KEY); if (raw) P = { ...empty(), ...JSON.parse(raw) }; } catch { /* boş başla */ }
  try { hasToken = !!(await SecureStore.getItemAsync(TOKEN)); } catch { hasToken = false; }
  emit();
}

export function useKopruState() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => snap);
}

export async function setConfig(url: string, token: string | null, enable: boolean) {
  await load();
  const u = url.trim().replace(/\/+$/, '') || DEFAULT_URL;
  if (u !== P.url) P = { ...P, cur: {}, mark: {}, known: {}, sig: {} };
  P.url = u;
  if (token && token.trim()) { await SecureStore.setItemAsync(TOKEN, token.trim()); hasToken = true; }
  P.enabled = enable && hasToken;
  await save(); emit();
  if (P.enabled) void runner?.();
}

export async function setEnabled(on: boolean) { await load(); P.enabled = on && hasToken; await save(); emit(); if (P.enabled) void runner?.(); }

export async function forget() {
  await SecureStore.deleteItemAsync(TOKEN).catch(() => {});
  hasToken = false; P = { ...empty() }; await save(); emit();
}

let runner: (() => Promise<string>) | null = null;
export function syncNow(): Promise<string> { return runner ? runner() : Promise.resolve('Uygulama hazır değil'); }

class AuthError extends Error {}
class HttpError extends Error { constructor(public code: number, public detail: string) { super(`sunucu ${code}: ${detail}`); } }

/** Hatanın gerçek sebebi (zaman aşımı, ağ, 4xx/5xx…). */
function explain(e: unknown): string {
  if (e instanceof AuthError) return 'Token geçersiz (401) — Köprü ayarlarından yeniden gir';
  if (e instanceof HttpError) return e.code >= 500 ? `Sunucu hatası (${e.code}); sonra yeniden denenecek` : `Sunucu isteği reddetti (${e.code}): ${e.detail}`;
  const err = e as Error;
  if (err?.name === 'AbortError') return 'Zaman aşımı: sunucu 20 sn içinde yanıt vermedi; sonra yeniden denenecek';
  if (e instanceof TypeError && /network request failed/i.test(err.message)) return 'Ağ hatası: internet yok, adres bulunamadı ya da bağlantı kurulamadı';
  if (e instanceof SyntaxError) return `Sunucu yanıtı okunamadı: ${err.message}`;
  return `Hata: ${err?.message ?? String(e)}`;
}

async function http(method: 'GET' | 'POST', path: string, token: string, body?: unknown) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20_000);
  try {
    const r = await fetch(P.url + path, {
      method, signal: ctl.signal,
      headers: { authorization: `Bearer ${token}`, accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 401) throw new AuthError();
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new HttpError(r.status, String(j.error ?? ''));
    return j as { rows?: Row[]; more?: boolean; next?: string; ok?: boolean };
  } finally { clearTimeout(t); }
}

/** Açık Defter'in eşitleme kancası: App içinde bir kez çağrılır. */
export function useKopru(store: Store, update: (fn: (s: Store) => Store) => void) {
  const ref = useRef(store);
  ref.current = store;

  useEffect(() => {
    const stampOf = (id: string) => P.sig[`d:${id}`]?.at ?? 0;
    /** İçerik imzası değişince "updated" artar (bu kayıtlarda düzenleme zamanı tutulmuyor). */
    const stamped = (key: string, sig: string) => {
      const now = Date.now();
      if (P.sig[key]?.s !== sig) P.sig[key] = { s: sig, at: Math.max(now, (P.sig[key]?.at ?? 0) + 1) };
      return P.sig[key].at;
    };
    const none = async () => {};

    const tables: {
      path: string;
      pushOnly?: boolean;
      local: () => Row[];
      apply: (rows: Row[]) => Promise<void>;
    }[] = [
      {
        path: 'defter/items',
        local: () => ref.current.entries.filter(syncableEntry).map((e) => entryRow(e, ref.current.categories)),
        apply: async (rows) => {
          let res: ReturnType<typeof applyItems> | null = null;
          update((s) => { res = applyItems(s, rows); return res.store; });
          const r = res as ReturnType<typeof applyItems> | null;
          if (!r) return;
          for (const id of r.cancel) void cancelReminder(id);
          for (const e of r.schedule) {
            const x = await scheduleReminder(e.date, e.reminderAt!, e.text).catch(() => null);
            if (x && x.ok) update((s) => ({ ...s, entries: s.entries.map((y) => (y.id === e.id ? { ...y, notificationId: x.id } : y)) }));
          }
        },
      },
      {
        path: 'defter/deadlines',
        local: () => {
          const now = Date.now();
          return ref.current.deadlines.map((d) => {
            const k = `d:${d.id}`, s = deadlineSig(d);
            if (P.sig[k]?.s !== s) P.sig[k] = { s, at: Math.max(now, (P.sig[k]?.at ?? 0) + 1) };
            return deadlineRow(d, P.sig[k].at);
          });
        },
        apply: async (rows) => {
          let res: ReturnType<typeof applyDeadlines> | null = null;
          update((s) => { res = applyDeadlines(s, rows, stampOf); return res.store; });
          const r = res as ReturnType<typeof applyDeadlines> | null;
          for (const id of r?.cancel ?? []) void cancelReminder(id);
          await new Promise((res) => setTimeout(res, 0));
          // gelen satırların imzasını kaydet ki geri gönderilmesin; hatırlatmayı kur (özel zaman ya da bir gün önce 19:00)
          for (const row of rows) {
            const d = ref.current.deadlines.find((x) => x.id === row.id);
            if (row.deleted) { delete P.sig[`d:${row.id}`]; continue; }
            if (!d) continue;
            P.sig[`d:${row.id}`] = { s: deadlineSig(d), at: Number(row.updated) };
            if (!d.done && !d.notifId) {
              const [rd, rt] = d.remind ? d.remind.split(' ') : [addDays(d.due, -1), '19:00'];
              const x = await scheduleReminder(rd as typeof d.due, rt, `${d.kind === 'sınav' ? 'Sınav' : 'Teslim'}: ${d.course ? d.course + ' – ' : ''}${d.title} (${d.due.slice(8)}.${d.due.slice(5, 7)})`).catch(() => null);
              if (x && x.ok) update((s) => ({ ...s, deadlines: s.deadlines.map((y) => (y.id === d.id ? { ...y, notifId: x.id } : y)) }));
            }
          }
        },
      },
      // ---- salt okunur tablolar (Claude okur): kategoriler, ders programı/tekrarlar, not ortalaması
      { path: 'defter/categories', pushOnly: true, apply: none,
        local: () => ref.current.categories.map((c) => categoryRow(c, stamped(`c:${c.id}`, `${c.name}|${c.color}`))) },
      { path: 'defter/recurrences', pushOnly: true, apply: none,
        local: () => ref.current.recurrences.map((r) => recurrenceRow(r, ref.current.categories,
          stamped(`r:${r.id}`, [r.text, r.rule, r.startDate, r.skipped.length, r.isTask, r.categoryId ?? ''].join('|')))) },
      { path: 'defter/grades', pushOnly: true, apply: none,
        local: () => ref.current.grades.map((g) => gradeRow(g, stamped(`g:${g.id}`, JSON.stringify([g.name, g.credit, g.retake, g.items])))) },
    ];

    const run = async (): Promise<string> => {
      await load();
      if (!P.enabled || !hasToken) return 'Eşitleme kapalı';
      if (busy) return 'Zaten eşitleniyor';
      const token = await SecureStore.getItemAsync(TOKEN).catch(() => null);
      if (!token) { P.status = 'Token okunamadı; yeniden gir'; emit(); return P.status; }
      busy = true; emit();
      let pulled = 0, pushed = 0, deleted = 0, held = 0;
      try {
        for (const t of tables) {
          // 1) çek (salt okunur tablolarda yok)
          let cursor = P.cur[t.path] ?? '0';
          for (let guard = 0; guard < 50 && !t.pushOnly; guard++) {
            const r = await http('GET', `/api/${t.path}?since=${encodeURIComponent(cursor)}&limit=500`, token);
            const rows = r.rows ?? [];
            if (rows.length) {
              await t.apply(rows);
              await new Promise((res) => setTimeout(res, 0)); // update'in ref'e yansıması için
              const known = new Set(P.known[t.path] ?? []);
              rows.forEach((x) => (x.deleted ? known.delete(x.id) : known.add(x.id)));
              P.known[t.path] = [...known];
              pulled += rows.length;
            }
            cursor = r.next ?? cursor; P.cur[t.path] = cursor; await save();
            if (!r.more) break;
          }
          // 2) gönder
          const local = t.local();
          const mark = P.mark[t.path] ?? 0;
          const changed = local.filter((x) => x.updated > mark);
          const known = new Set(P.known[t.path] ?? []);
          const ids = new Set(local.map((x) => x.id));
          let gone = [...known].filter((id) => !ids.has(id));
          if (gone.length > MAX_MASS_DELETE && gone.length * 2 > known.size) { held += gone.length; gone = []; }
          const now = Date.now();
          const out: Row[] = [...changed, ...gone.map((id) => ({ id, updated: now, deleted: 1 }))];
          for (let i = 0; i < out.length; i += 400) await http('POST', `/api/${t.path}`, token, { rows: out.slice(i, i + 400) });
          if (out.length) {
            changed.forEach((x) => known.add(x.id)); gone.forEach((id) => known.delete(id));
            P.known[t.path] = [...known];
            P.mark[t.path] = Math.max(mark, ...changed.map((x) => x.updated));
          }
          pushed += changed.length; deleted += gone.length;
        }
        const time = new Date().toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        P.status = [`${time} eşitlendi`, pulled ? `${pulled} geldi` : '', pushed ? `${pushed} gitti` : '', deleted ? `${deleted} silindi` : '',
          held ? `⚠ ${held} silme bekletildi (çok sayıda kayıp; veri sıfırlanmış olabilir)` : ''].filter(Boolean).join(' · ');
        void http('POST', '/api/status', token, { app: 'defter', ok: true, version: APP_VERSION }).catch(() => {});
      } catch (e) {
        P.status = explain(e);
        void http('POST', '/api/status', token, { app: 'defter', ok: false, error: P.status, version: APP_VERSION }).catch(() => {});
      } finally {
        busy = false; await save(); emit();
      }
      return P.status;
    };

    runner = run;
    void load();
    const first = setTimeout(() => void run(), 2500);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') void run(); });
    return () => { clearTimeout(first); sub.remove(); if (runner === run) runner = null; };
  }, [update]);

  // kayıttan 5 sn sonra (art arda değişiklikler birleşir)
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!P.enabled) return;
    const t = setTimeout(() => void runner?.(), 5000);
    return () => clearTimeout(t);
  }, [store.entries, store.deadlines]);
}
