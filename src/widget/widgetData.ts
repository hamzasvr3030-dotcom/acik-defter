// Widget verisi: kayıtlı depoyu doğrudan okur (uygulama kapalıyken de çalışır).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import React from 'react';
import { addDays, todayISO, weekDates, weekKey } from '../lib/dates';
import { WeekData, WeekWidget } from './WeekWidget';
import { DEFAULT_SETTINGS, Store, emptyStore, itemsForDate } from '../lib/model';
import { STORE_KEY } from '../storeKey';
import { TodayWidget, WidgetData } from './TodayWidget';

export const WIDGET_NAME = 'Bugun';
export const WEEK_WIDGET = 'Hafta';
export const TOMORROW_WIDGET = 'Yarin';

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

export function widgetDataFrom(store: Store, offset = 0): WidgetData {
  const date = addDays(todayISO(), offset);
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

export function weekDataFrom(store: Store): WeekData {
  const today = todayISO();
  const mode = store.settings.theme;
  const dark = mode === 'dark' || (mode === 'system' && Appearance.getColorScheme() === 'dark');
  const dates = weekDates(today, store.settings.firstDayOfWeek);
  return {
    days: dates.map((date) => ({ date, items: itemsForDate(store, date) })), today,
    priorities: store.priorities?.[weekKey(dates[0])] ?? [],
    designId: store.settings.designId, dark, locked: !!store.settings.pinHash,
  };
}

export async function loadWeekData(): Promise<WeekData> {
  return weekDataFrom(await readStore());
}

export async function loadWidgetData(offset = 0): Promise<WidgetData> {
  return widgetDataFrom(await readStore(), offset);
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
    const tom = widgetDataFrom(store, 1);
    await requestWidgetUpdate({
      widgetName: TOMORROW_WIDGET,
      renderWidget: (info) => React.createElement(TodayWidget, { data: tom, maxRows: rowsFor(info.height), tomorrow: true }),
    });
    const week = weekDataFrom(store);
    await requestWidgetUpdate({
      widgetName: WEEK_WIDGET,
      renderWidget: (info) => React.createElement(WeekWidget, { data: week, height: info.height, width: info.width }),
    });
  } catch {
    // Widget eklenmemişse veya platform desteklemiyorsa sessizce geç.
  }
}

export { rowsFor };
