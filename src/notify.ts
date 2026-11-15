// Yerel hatırlatıcılar. Sunucu yok; bildirimi işletim sistemi saklar.

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { ISODate, localDateTime } from './lib/dates';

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

async function ensureReady(): Promise<boolean> {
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
