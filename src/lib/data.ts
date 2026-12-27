import { DEFAULT_PROVINCE } from './opet';
import type { AppData, Vehicle } from './types';

export const DEFAULT_DATA: AppData = {
  version: 1,
  vehicles: [],
  docs: [],
  maintenance: [],
  fuel: [],
  parking: [],
  settings: {
    userName: '',
    notifyDaysBefore: [30, 7, 3, 1],
    fuelProvince: DEFAULT_PROVINCE,
    fuelPrices: {},
  },
};

/** Eski sürümlerde kaydedilen verileri güncel biçime getirir; hiçbir kaydı silmez. */
export function migrate(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') return DEFAULT_DATA;
  const r = raw as Partial<AppData>;
  const vehicles: Vehicle[] = Array.isArray(r.vehicles) ? r.vehicles : [];
  return {
    version: 1,
    vehicles: vehicles.map((v) => ({ ...v, kind: v.kind ?? 'otomobil' })),
    docs: Array.isArray(r.docs) ? r.docs : [],
    maintenance: Array.isArray(r.maintenance) ? r.maintenance : [],
    fuel: Array.isArray(r.fuel) ? r.fuel : [],
    parking: Array.isArray(r.parking) ? r.parking : [],
    settings: { ...DEFAULT_DATA.settings, ...(r.settings ?? {}) },
  };
}
