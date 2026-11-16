// Widget verisi: kayıtlı depoyu doğrudan okur (uygulama kapalıyken de çalışır).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import React from 'react';
import { todayISO } from '../lib/dates';
import { DEFAULT_SETTINGS, Store, emptyStore, itemsForDate } from '../lib/model';
import { STORE_KEY } from '../storeKey';
import { TodayWidget, WidgetData } from './TodayWidget';

export const WIDGET_NAME = 'Bugun';

async function readStore(): Promise<Store> {
  try {
    const raw = await AsyncStorage.getItem(STORE_KEY);
    if (!raw) return emptyStore();
    const s = JSON.parse(raw) as Store;
    return { ...emptyStore(), ...s, settings: { ...DEFAULT_SETTINGS, ...(s.settings ?? {}) } };
  } catch {
    return emptyStore();
  }
}

export function widgetDataFrom(store: Store): WidgetData {
  const date = todayISO();
  const mode = store.settings.theme;
  const dark = mode === 'dark' || (mode === 'system' && Appearance.getColorScheme() === 'dark');
  return {
    date,
    items: itemsForDate(store, date),
    designId: store.settings.designId,
    dark,
    // Şifre kilidi varsa kayıtlar ana ekranda gösterilmez.
    locked: !!store.settings.pinHash,
  };
}

export async function loadWidgetData(): Promise<WidgetData> {
  return widgetDataFrom(await readStore());
}

function rowsFor(height: number) {
  return Math.max(1, Math.min(10, Math.floor((height - 90) / 22)));
}

/** Uygulama içinden çağrılır: ana ekrandaki widget'ları yeni veriyle yeniden çizer. */
export async function refreshWidgets(store: Store): Promise<void> {
  try {
    const data = widgetDataFrom(store);
    await requestWidgetUpdate({
      widgetName: WIDGET_NAME,
      renderWidget: (info) => React.createElement(TodayWidget, { data, maxRows: rowsFor(info.height) }),
    });
  } catch {
    // Widget eklenmemişse veya platform desteklemiyorsa sessizce geç.
  }
}

export { rowsFor };
