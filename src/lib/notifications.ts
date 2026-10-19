import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { addDays, formatDate, parseISODate } from './date';
import { DOC_INFO, templateFor } from './knowledge';
import type { AppData } from './types';

const supported = Platform.OS === 'ios' || Platform.OS === 'android';
const CHANNEL_ID = 'hatirlatmalar';
// iOS aynı anda en fazla 64 planlı bildirime izin verir.
const MAX_SCHEDULED = 60;
/** Tüm hatırlatmalar saat 12:00'de gönderilir. */
const NOTIFY_HOUR = 12;

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Hatırlatmalar',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#1D4ED8',
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return req.granted;
}

type Planned = { date: Date; title: string; body: string };

function at(iso: string, hour: number): Date {
  const d = parseISODate(iso);
  d.setHours(hour, 0, 0, 0);
  return d;
}

function plan(data: AppData): Planned[] {
  const { notifyDaysBefore } = data.settings;
  const now = Date.now();
  const out: Planned[] = [];
  const vehicleName = (id: string) => {
    const v = data.vehicles.find((x) => x.id === id);
    return v ? `${v.brand} ${v.model} (${v.plate})` : 'Aracın';
  };

  for (const doc of data.docs) {
    const info = DOC_INFO[doc.type];
    const offsets = [...new Set([...notifyDaysBefore, 0])].sort((a, b) => b - a);
    for (const days of offsets) {
      const date = at(addDays(doc.expiryDate, -days), NOTIFY_HOUR);
      if (date.getTime() <= now) continue;
      out.push({
        date,
        title:
          days === 0
            ? `${info.label} bugün sona eriyor!`
            : days === 1
              ? `${info.label} yarın sona eriyor!`
              : `${info.label} bitişine ${days} gün kaldı`,
        body: `${vehicleName(doc.vehicleId)} · Son gün ${formatDate(doc.expiryDate)}. ${
          doc.type === 'muayene' ? 'Randevunu almayı unutma.' : 'Yenilemeyi unutma.'
        }`,
      });
    }
    // Süresi geçmiş zorunlu belge için ertesi gün tekrar uyar
    const after = at(addDays(doc.expiryDate, 1), NOTIFY_HOUR);
    if (info.mandatory && after.getTime() > now) {
      out.push({
        date: after,
        title: `${info.label} süresi doldu`,
        body: `${vehicleName(doc.vehicleId)} için ceza riskine karşı hemen yenile.`,
      });
    }
  }

  // Tarihe bağlı bakım hatırlatmaları (yalnızca her türün en son kaydı)
  const latest = new Map<string, (typeof data.maintenance)[number]>();
  for (const r of data.maintenance) {
    if (!r.nextDate) continue;
    const key = `${r.vehicleId}:${r.category}`;
    const prev = latest.get(key);
    if (!prev || r.date > prev.date) latest.set(key, r);
  }
  for (const r of latest.values()) {
    for (const days of [7, 0]) {
      const date = at(addDays(r.nextDate!, -days), NOTIFY_HOUR);
      if (date.getTime() <= now) continue;
      out.push({
        date,
        title: days === 0 ? `${templateFor(r.category).label} zamanı geldi` : `${templateFor(r.category).label} için 1 hafta kaldı`,
        body: `${vehicleName(r.vehicleId)} · Planlanan tarih ${formatDate(r.nextDate!)}.`,
      });
    }
  }

  return out.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MAX_SCHEDULED);
}

let lastSignature = '';
let running: Promise<void> | null = null;

/** Tüm hatırlatmaları verilerden yeniden kurar. Veri değişmediyse hiçbir şey yapmaz. */
export async function syncNotifications(data: AppData): Promise<void> {
  if (!supported) return;
  const signature = JSON.stringify({
    d: data.docs.map((x) => [x.id, x.type, x.expiryDate, x.vehicleId]),
    m: data.maintenance.filter((x) => x.nextDate).map((x) => [x.id, x.category, x.date, x.nextDate]),
    v: data.vehicles.map((x) => [x.id, x.brand, x.model, x.plate]),
    s: data.settings.notifyDaysBefore,
  });
  if (signature === lastSignature) return;
  // Üst üste gelen çağrıları sıraya al
  if (running) await running;
  running = (async () => {
    try {
      const perm = await Notifications.getPermissionsAsync();
      if (!perm.granted) return;
      await Notifications.cancelAllScheduledNotificationsAsync();
      for (const p of plan(data)) {
        await Notifications.scheduleNotificationAsync({
          content: { title: p.title, body: p.body, sound: true },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: p.date,
            channelId: CHANNEL_ID,
          },
        });
      }
      lastSignature = signature;
    } catch (e) {
      console.warn('Bildirimler planlanamadı', e);
    } finally {
      running = null;
    }
  })();
  await running;
}

export function resetNotificationSignature() {
  lastSignature = '';
}

export async function sendTestNotification(): Promise<boolean> {
  if (!(await ensureNotificationPermission())) return false;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'MYcar', body: 'Bildirimler çalışıyor. Hatırlatmalarını zamanında alacaksın.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: CHANNEL_ID },
  });
  return true;
}
