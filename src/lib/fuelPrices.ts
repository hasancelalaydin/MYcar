import { Platform } from 'react-native';

import { fetchOpet, type LivePrices } from './opet';

/**
 * Güncel pompa fiyatları Opet'in resmi fiyat servisinden alınır.
 * Telefonda doğrudan Opet'e, web önizlemesinde ise kendi sunucu rotamız üzerinden gidilir.
 */
export async function fetchFuelPrices(province: number, signal?: AbortSignal): Promise<LivePrices | undefined> {
  try {
    if (Platform.OS === 'web') {
      const res = await fetch(`/api/yakit?il=${province}`, { signal });
      if (!res.ok) return undefined;
      return (await res.json()) as LivePrices;
    }
    return await fetchOpet(province, signal);
  } catch {
    return undefined;
  }
}

/** Uygulama açıkken fiyatların yenilenme aralığı. */
export const REFRESH_MS = 30 * 60 * 1000;
