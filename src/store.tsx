// Veri deposu: bellekte tek belge, AsyncStorage içinde kalıcı.

import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import { DEFAULT_SETTINGS, Store, emptyExtras, emptyStore } from './lib/model';
import { STORE_KEY as KEY } from './storeKey';
import { refreshWidgets } from './widget/widgetData';
const SAVE_DELAY_MS = 300;

interface Ctx {
  store: Store;
  /** Depoyu saf bir işlevle günceller. */
  update: (fn: (s: Store) => Store) => void;
  replace: (s: Store) => void;
  loadError: boolean;
}

const StoreContext = createContext<Ctx>(null as unknown as Ctx);
export const useStore = () => useContext(StoreContext);

function hydrate(raw: string | null): Store {
  if (!raw) return { ...emptyStore(), settings: { ...DEFAULT_SETTINGS, designId: 'defter' } };
  const parsed = JSON.parse(raw) as Partial<Store>;
  const base = emptyStore();
  return {
    version: 1,
    entries: Array.isArray(parsed.entries) ? parsed.entries : base.entries,
    recurrences: Array.isArray(parsed.recurrences) ? parsed.recurrences : base.recurrences,
    notes: Array.isArray(parsed.notes) ? parsed.notes : base.notes,
    weekNotes: parsed.weekNotes && typeof parsed.weekNotes === 'object' ? parsed.weekNotes : {},
    settings: migrate({ ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) }, parsed.settings),
    ...(() => {
      const x = emptyExtras();
      const p = parsed as Record<string, unknown>;
      for (const k of Object.keys(x) as (keyof typeof x)[]) {
        const v = p[k];
        if (v !== undefined && v !== null && typeof v === typeof x[k]) (x as Record<string, unknown>)[k] = v;
      }
      return x;
    })(),
  };
}

/** 1.x verisiyle ilk açılışta 2.0 defter görünümüne bir kez geçilir. */
function migrate(s: Store['settings'], raw: Partial<Store['settings']> | undefined): Store['settings'] {
  if (raw && raw.v2 !== true) return { ...s, designId: 'defter', paper: 'lined', handFont: true, v2: true };
  return s;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<Store | null>(null);
  const [loadError, setLoadError] = useState(false);
  const latest = useRef<Store | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  // Okuma başarısız olduysa mevcut veri üzerine yazılmasın.
  const canWrite = useRef(false);

  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (!dirty.current || !latest.current || !canWrite.current) return;
    dirty.current = false;
    const saved = latest.current;
    AsyncStorage.setItem(KEY, JSON.stringify(saved))
      .then(() => {
        if (Platform.OS === 'android') void refreshWidgets(saved);
      })
      .catch(() => {
        dirty.current = true;
      });
  }, []);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!alive) return;
        const s = hydrate(raw);
        latest.current = s;
        canWrite.current = true;
        setStore(s);
      })
      .catch(() => {
        if (!alive) return;
        // Bozuk veya okunamayan veri: boş başla ama üzerine yazma.
        latest.current = emptyStore();
        setLoadError(true);
        setStore(latest.current);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flush();
    });
    return () => {
      sub.remove();
      flush();
    };
  }, [flush]);

  const commit = useCallback((next: Store) => {
    latest.current = next;
    dirty.current = true;
    setStore(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  }, [flush]);

  const update = useCallback((fn: (s: Store) => Store) => {
    if (!latest.current) return;
    const next = fn(latest.current);
    if (next !== latest.current) commit(next);
  }, [commit]);

  const replace = useCallback((s: Store) => {
    // Kullanıcı yedekten geri yüklüyorsa, okunamayan eski verinin yerine yazmak istenir.
    canWrite.current = true;
    setLoadError(false);
    commit(s);
  }, [commit]);

  const value = useMemo(
    () => (store ? { store, update, replace, loadError } : null),
    [store, update, replace, loadError],
  );

  if (!value) return null;
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
