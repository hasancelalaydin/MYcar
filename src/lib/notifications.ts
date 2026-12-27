import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { maintenanceDue } from './analytics';
import { usageModel } from './ai/usage';
import { addDays, formatDate, formatDateLong, parseISODate } from './date';
import { formatNumber } from './format';
import { DOC_INFO, reminderTitle } from './knowledge';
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

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Hatırlatmalar',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#1D4ED8',
  });
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  await ensureChannel();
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
        title: reminderTitle(doc.type, days),
        body: `${vehicleName(doc.vehicleId)} · Son gün ${formatDate(doc.expiryDate)}. ${
          doc.type === 'mtv' ? 'Ödemeyi unutma.' : doc.type === 'muayene' ? 'Randevunu almayı unutma.' : 'Yenilemeyi unutma.'
        }`,
      });
    }
    // Süresi geçmiş zorunlu belge için ertesi gün tekrar uyar
    const after = at(addDays(doc.expiryDate, 1), NOTIFY_HOUR);
    if (info.mandatory && after.getTime() > now) {
      out.push({
        date: after,
        title: info.expiredTitle,
        body: `${vehicleName(doc.vehicleId)} · ${info.expiredAdvice}`,
      });
    }
  }

  // Bakım hatırlatmaları: her türün yalnızca en son kaydına göre (hedefi kaldırılan eski kayıt uyarmaz)
  for (const vehicle of data.vehicles) {
    const usage = usageModel(data, vehicle);
    for (const d of maintenanceDue(data, vehicle, usage)) {
      const { nextDate, nextKm } = d.lastRecord;
      if (nextDate) {
        for (const days of [7, 0]) {
          const date = at(addDays(nextDate, -days), NOTIFY_HOUR);
          if (date.getTime() <= now) continue;
          out.push({
            date,
            title: days === 0 ? `${d.title} zamanı geldi` : `${d.title} için 1 hafta kaldı`,
            body: `${vehicleName(vehicle.id)} · Planlanan tarih ${formatDate(nextDate)}.`,
          });
        }
      }
      // Km hedefi: kullanım modeli hedefe ulaşılacak günü tahmin eder, bir hafta önceden uyarılır
      if (usage?.reliable && d.predictedDate && nextKm !== undefined) {
        const date = at(addDays(d.predictedDate, -7), NOTIFY_HOUR);
        if (date.getTime() <= now) continue;
        out.push({
          date,
          title: `${d.title} yaklaşıyor`,
          body: `${vehicleName(vehicle.id)} · Kullanımına göre ${formatNumber(nextKm)} km’ye tahminen ${formatDateLong(d.predictedDate)} civarı ulaşacaksın.`,
        });
      }
    }
  }

  return out.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MAX_SCHEDULED);
}

let lastSignature = '';
let running: Promise<void> | null = null;
let pending: AppData | null = null;

async function apply(data: AppData): Promise<void> {
  const planned = plan(data);
  const signature = JSON.stringify(planned.map((p) => [p.date.getTime(), p.title, p.body]));
  if (signature === lastSignature) return;
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    await ensureChannel();
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const p of planned) {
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
  }
}

/** Tüm hatırlatmaları verilerden yeniden kurar. Veri değişmediyse hiçbir şey yapmaz. */
export function syncNotifications(data: AppData): Promise<void> {
  if (!supported) return Promise.resolve();
  // Üst üste gelen çağrılar birleşir: yalnızca en son veri planlanır, bildirimler iki kez kurulmaz
  pending = data;
  if (running) return running;
  running = (async () => {
    while (pending) {
      const next = pending;
      pending = null;
      await apply(next);
    }
    running = null;
  })();
  return running;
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
