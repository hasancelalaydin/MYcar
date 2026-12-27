// Yakıt ve bakım formlarının ortak kilometre kontrolleri.

import { daysBetween, formatDate, toISODate, todayISO } from './date';
import { formatNumber } from './format';
import type { AppData, Vehicle } from './types';

export const MAX_KM = 2_000_000;

function recordsOf(data: AppData, vehicleId: string, ignoreId?: string) {
  return [...data.fuel, ...data.maintenance].filter((r) => r.vehicleId === vehicleId && r.id !== ignoreId);
}

/** Km zamanla geriye gidemez: kayıt aracın diğer kayıtlarıyla tutarlı olmalı. Sorun varsa hata metni döner. */
export function odometerError(data: AppData, vehicle: Vehicle, date: string, km: number, ignoreId?: string): string | undefined {
  if (km > MAX_KM) return 'Kilometre çok yüksek; rakamları kontrol et.';
  const others = recordsOf(data, vehicle.id, ignoreId);
  const earlierHigher = others.filter((r) => r.date < date && r.km > km).sort((a, b) => b.km - a.km)[0];
  if (earlierHigher) return `${formatDate(earlierHigher.date)} tarihli kayıtta ${formatNumber(earlierHigher.km)} km var; km geriye gidemez.`;
  const laterLower = others.filter((r) => r.date > date && r.km < km).sort((a, b) => a.km - b.km)[0];
  if (laterLower) return `${formatDate(laterLower.date)} tarihli kayıtta ${formatNumber(laterLower.km)} km var; tarihi veya km’yi kontrol et.`;
  if (date === todayISO() && km < vehicle.km) return `Aracın kayıtlı km’si ${formatNumber(vehicle.km)}; bugünkü kayıt bundan düşük olamaz.`;
  return undefined;
}

/**
 * Girilen km son bilinen km'den beklenmedik kadar ileri gidiyorsa (ör. fazladan bir sıfır) o km'yi döndürür;
 * form kullanıcıdan onay ister. Günde 1.500 km'den fazlası olağan dışı sayılır.
 */
export function suspiciousJumpFrom(data: AppData, vehicle: Vehicle, date: string, km: number, ignoreId?: string): number | undefined {
  const known = [{ date: toISODate(new Date(vehicle.createdAt)), km: vehicle.km }, ...recordsOf(data, vehicle.id, ignoreId)];
  const earlier = known.filter((p) => p.date <= date);
  if (earlier.length === 0) return undefined;
  const last = earlier.reduce((a, b) => (b.km > a.km ? b : a));
  const days = Math.max(1, daysBetween(last.date, date));
  return km - last.km > Math.max(3000, days * 1500) ? last.km : undefined;
}
