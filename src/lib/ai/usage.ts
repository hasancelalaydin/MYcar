// Kullanım alışkanlığı modeli: yakıt ve bakım kayıtlarındaki (tarih, km) noktalarına doğrusal regresyon
// uygulayarak sürücünün günlük ortalama km'sini öğrenir; bir km hedefine hangi tarihte ulaşılacağını tahmin eder.

import { addDays, daysUntil, formatDateLong, parseISODate, todayISO } from '../date';
import type { AppData, Vehicle } from '../types';
import { linearRegression } from './stats';

export type UsageModel = {
  /** Günde ortalama km (regresyon eğimi) */
  kmPerDay: number;
  /** Bugün için tahmini kilometre */
  estimatedKmToday: number;
  /** Modelin uyumu (R², 0–1) */
  r2: number;
  /** Modelin öğrendiği kayıt sayısı */
  points: number;
  /** İlk ve son kayıt arasındaki gün */
  spanDays: number;
  /** Tahminlerin güvenilir sayılması için yeterli veri var mı */
  reliable: boolean;
};

const DAY = 86400000;
const dayNumber = (iso: string) => Math.round(parseISODate(iso).getTime() / DAY);

/** Son bir yılın kayıtlarından kullanım modelini çıkarır; veri yetersizse undefined döner. */
export function usageModel(data: AppData, vehicle: Vehicle): UsageModel | undefined {
  const today = dayNumber(todayISO());
  const byDay = new Map<number, number>();
  for (const r of [...data.fuel, ...data.maintenance]) {
    if (r.vehicleId !== vehicle.id) continue;
    const d = dayNumber(r.date);
    if (today - d > 365) continue;
    // Aynı gündeki kayıtlardan en yüksek km alınır
    byDay.set(d, Math.max(byDay.get(d) ?? 0, r.km));
  }
  const days = [...byDay.keys()].sort((a, b) => a - b);
  if (days.length < 2) return undefined;
  const spanDays = days[days.length - 1] - days[0];
  if (spanDays < 7) return undefined;

  const model = linearRegression(days, days.map((d) => byDay.get(d)!));
  if (!model || model.slope <= 0) return undefined;

  const lastKm = Math.max(...byDay.values());
  const estimatedKmToday = Math.max(lastKm, Math.round(model.slope * today + model.intercept));
  return {
    kmPerDay: model.slope,
    estimatedKmToday,
    r2: model.r2,
    points: days.length,
    spanDays,
    reliable: days.length >= 3 && spanDays >= 14 && model.r2 >= 0.8,
  };
}

/** "tahmini 12 Mart 2027" veya hedefe tahminen ulaşıldıysa "kullanımına göre şu an ulaşmış olabilirsin" */
export function predictedText(iso: string): string {
  return daysUntil(iso) <= 0 ? 'kullanımına göre şu an ulaşmış olabilirsin' : `tahmini ${formatDateLong(iso)}`;
}

/** Hedef km'ye tahminen hangi gün ulaşılacağı (10 yıldan uzaksa tahmin verilmez). */
export function predictDateForKm(model: UsageModel, targetKm: number): string | undefined {
  const days = Math.ceil((targetKm - model.estimatedKmToday) / model.kmPerDay);
  if (!isFinite(days) || days > 3650) return undefined;
  return addDays(todayISO(), Math.max(0, days));
}
