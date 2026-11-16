// Yerel hatırlatıcılar. Sunucu yok; bildirimi işletim sistemi saklar.

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ISODate, addDays, localDateTime, todayISO } from './lib/dates';
import { Recurrence, nextOccurrences } from './lib/model';

const CHANNEL = 'hatirlaticilar';
let ready = false;

export function initNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Bildirim kanalını hazırlar ve gerekirse izin ister. */
export async function ensureReady(): Promise<boolean> {
  if (Platform.OS === 'android' && !ready) {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Hatırlatıcılar',
      importance: Notifications.AndroidImportance.HIGH,
    });
    ready = true;
  }
  let perm = await Notifications.getPermissionsAsync();
  if (!perm.granted && perm.canAskAgain) {
    perm = await Notifications.requestPermissionsAsync();
  }
  return perm.granted;
}

export type ScheduleResult =
  | { ok: true; id: string }
  | { ok: false; reason: 'past' | 'denied' | 'error' };

export async function scheduleReminder(
  date: ISODate, time: string, text: string,
): Promise<ScheduleResult> {
  const when = localDateTime(date, time);
  if (when.getTime() <= Date.now()) return { ok: false, reason: 'past' };
  try {
    if (!(await ensureReady())) return { ok: false, reason: 'denied' };
    const id = await Notifications.scheduleNotificationAsync({
      content: { title: 'Hatırlatıcı', body: text, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: when,
        channelId: CHANNEL,
      },
    });
    return { ok: true, id };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

export async function cancelReminder(id: string | null): Promise<void> {
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // Bildirim zaten gösterilmiş veya silinmiş olabilir.
  }
}

export async function cancelAllReminders(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // yoksay
  }
}

// ---------- Tekrarlayan kayıt hatırlatıcıları ----------
//
// Tekrarın gelecekteki ilk REC_COUNT günü (en çok REC_HORIZON gün ileri) tek
// tek tarihli bildirim olarak planlanır. Planlanan kimlikler depodan ayrı
// tutulur; böylece planlama depoyu değiştirmez ve döngü oluşmaz. Uygulama her
// öne geldiğinde pencere ileri kaydırılır.


const REC_KEY = 'planner:recnotif:v1';
const REC_COUNT = 10;
const REC_HORIZON = 60;
const REFRESH_WHEN_DAYS_LEFT = 14;

interface RecPlan {
  sig: string;
  ids: string[];
  until: string; // planlanan son gün
}

function signature(r: Recurrence): string {
  return JSON.stringify([r.text, r.rule, r.startDate, r.reminderAt, [...r.skipped].sort()]);
}

let syncing: Promise<void> | null = null;
let pending: Recurrence[] | null = null;

/** Tekrarların bildirimlerini günceller. Aynı anda gelen çağrılar sıraya alınır. */
export function syncRecurringReminders(recs: Recurrence[]): Promise<void> {
  pending = recs;
  if (!syncing) {
    syncing = (async () => {
      while (pending) {
        const next = pending;
        pending = null;
        await syncOnce(next);
      }
    })().finally(() => {
      syncing = null;
    });
  }
  return syncing;
}

async function syncOnce(recs: Recurrence[]): Promise<void> {
  let plans: Record<string, RecPlan> = {};
  try {
    plans = JSON.parse((await AsyncStorage.getItem(REC_KEY)) ?? '{}');
  } catch {
    plans = {};
  }
  const today = todayISO();
  const wanted = new Map(recs.filter((r) => r.reminderAt).map((r) => [r.id, r]));
  const out: Record<string, RecPlan> = {};

  // Silinmiş veya hatırlatıcısı kaldırılmış tekrarlar
  for (const [id, plan] of Object.entries(plans)) {
    if (!wanted.has(id)) for (const n of plan.ids) await cancelReminder(n);
  }

  for (const r of wanted.values()) {
    const old = plans[r.id];
    const sig = signature(r);
    const fresh = old && old.sig === sig && old.until >= addDays(today, REFRESH_WHEN_DAYS_LEFT);
    if (fresh) {
      out[r.id] = old;
      continue;
    }
    if (old) for (const n of old.ids) await cancelReminder(n);
    const days = nextOccurrences(r, today, REC_COUNT, REC_HORIZON);
    const ids: string[] = [];
    let denied = false;
    for (const d of days) {
      const res = await scheduleReminder(d, r.reminderAt!, r.text);
      if (res.ok) ids.push(res.id);
      else if (res.reason === 'denied') {
        denied = true;
        break;
      }
    }
    if (denied) continue; // izin gelince sonraki eşitlemede yeniden denenir
    out[r.id] = { sig, ids, until: days[days.length - 1] ?? addDays(today, REC_HORIZON) };
  }
  await AsyncStorage.setItem(REC_KEY, JSON.stringify(out));
}

/** Yedekten geri yüklemeden önce: tüm planları unut (bildirimler ayrıca iptal edilir). */
export async function forgetRecurringPlans(): Promise<void> {
  await AsyncStorage.removeItem(REC_KEY);
}
