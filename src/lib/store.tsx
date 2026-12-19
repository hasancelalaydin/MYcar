import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { deleteStoredImage } from './files';
import { fetchFuelPrices, REFRESH_MS } from './fuelPrices';
import { uid } from './format';
import { priceKeyFor } from './knowledge';
import { DEFAULT_PROVINCE, type LivePrices } from './opet';
import { syncNotifications } from './notifications';
import type {
  AppData,
  DocReminder,
  FuelPrices,
  FuelRecord,
  MaintenanceRecord,
  ParkingSpot,
  Settings,
  Vehicle,
} from './types';

const STORAGE_KEY = 'mycar/data/v1';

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

function migrate(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') return DEFAULT_DATA;
  const r = raw as Partial<AppData>;
  return {
    version: 1,
    vehicles: Array.isArray(r.vehicles) ? r.vehicles : [],
    docs: Array.isArray(r.docs) ? r.docs : [],
    maintenance: Array.isArray(r.maintenance) ? r.maintenance : [],
    fuel: Array.isArray(r.fuel) ? r.fuel : [],
    parking: Array.isArray(r.parking) ? r.parking : [],
    settings: { ...DEFAULT_DATA.settings, ...(r.settings ?? {}) },
  };
}

type Store = {
  ready: boolean;
  data: AppData;
  activeVehicle?: Vehicle;
  setActiveVehicle(id: string): void;
  saveVehicle(v: Omit<Vehicle, 'id' | 'createdAt'> & { id?: string }): Vehicle;
  deleteVehicle(id: string): void;
  saveDoc(d: Omit<DocReminder, 'id'> & { id?: string }): void;
  deleteDoc(id: string): void;
  saveMaintenance(r: Omit<MaintenanceRecord, 'id'> & { id?: string }): void;
  deleteMaintenance(id: string): void;
  saveFuel(r: Omit<FuelRecord, 'id'> & { id?: string }): void;
  deleteFuel(id: string): void;
  saveParking(p: ParkingSpot): void;
  clearParking(vehicleId: string): void;
  updateSettings(patch: Partial<Settings>): void;
  updateFuelPrices(p: FuelPrices): void;
  /** Opet'ten güncel fiyatı çeker; başarılıysa true döner. */
  refreshFuelPrices(): Promise<boolean>;
  resetAll(): Promise<void>;
};

const Ctx = createContext<Store | null>(null);

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const i = list.findIndex((x) => x.id === item.id);
  if (i === -1) return [...list, item];
  const copy = [...list];
  copy[i] = item;
  return copy;
}

/** Yeni bir kayıt aracın km'sinden yüksekse araç km'sini günceller. */
function bumpKm(vehicles: Vehicle[], vehicleId: string, km: number): Vehicle[] {
  return vehicles.map((v) => (v.id === vehicleId && km > v.km ? { ...v, km } : v));
}

/**
 * Bir kaydın km'si değiştirilince ya da kayıt silinince: aracın km'si o kayıttan geldiyse
 * (yanlış yazılmış km gibi) kalan kayıtlardaki en yüksek km'ye geri çekilir.
 */
function settleKm(d: AppData, vehicleId: string, oldKm: number | undefined): Vehicle[] {
  if (oldKm === undefined) return d.vehicles;
  return d.vehicles.map((v) => {
    if (v.id !== vehicleId || v.km !== oldKm) return v;
    const kms = [...d.fuel, ...d.maintenance].filter((r) => r.vehicleId === vehicleId).map((r) => r.km);
    const max = kms.length ? Math.max(...kms) : v.km;
    return max < v.km ? { ...v, km: max } : v;
  });
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(DEFAULT_DATA);
  const [ready, setReady] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setData(migrate(JSON.parse(raw)));
      } catch (e) {
        console.warn('Veriler okunamadı', e);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch((e) => console.warn('Kaydedilemedi', e));
    }, 150);
    syncNotifications(data);
  }, [data, ready]);

  const update = useCallback((fn: (d: AppData) => AppData) => setData((d) => fn(d)), []);

  // Canlı yakıt fiyatı: açılışta, il değişince, uygulama öne gelince ve açıkken 30 dakikada bir yenilenir
  const province = data.settings.fuelProvince;
  const lastFetch = useRef(0);
  const applyPrices = useCallback(
    (p: LivePrices | undefined) => {
      if (!p) return false;
      lastFetch.current = Date.now();
      update((d) => ({
        ...d,
        settings: { ...d.settings, fuelPrices: { ...d.settings.fuelPrices, benzin: p.benzin, dizel: p.dizel, updatedAt: p.updatedAt, source: 'api' } },
      }));
      return true;
    },
    [update],
  );
  const refreshFuelPrices = useCallback(() => fetchFuelPrices(province).then(applyPrices), [province, applyPrices]);

  useEffect(() => {
    if (!ready) return;
    const run = () => {
      fetchFuelPrices(province).then(applyPrices);
    };
    const first = setTimeout(run, 0);
    const timer = setInterval(run, REFRESH_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && Date.now() - lastFetch.current > 5 * 60 * 1000) run();
    });
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      sub.remove();
    };
  }, [ready, province, applyPrices]);

  const store = useMemo<Store>(() => {
    const activeVehicle =
      data.vehicles.find((v) => v.id === data.settings.activeVehicleId) ?? data.vehicles[0];

    return {
      ready,
      data,
      activeVehicle,
      setActiveVehicle: (id) => update((d) => ({ ...d, settings: { ...d.settings, activeVehicleId: id } })),
      saveVehicle: (input) => {
        const existing = input.id ? data.vehicles.find((v) => v.id === input.id) : undefined;
        const vehicle: Vehicle = {
          ...input,
          id: existing?.id ?? uid(),
          createdAt: existing?.createdAt ?? new Date().toISOString(),
        };
        update((d) => ({
          ...d,
          vehicles: upsert(d.vehicles, vehicle),
          settings: existing ? d.settings : { ...d.settings, activeVehicleId: vehicle.id },
        }));
        return vehicle;
      },
      deleteVehicle: (id) =>
        update((d) => {
          d.fuel.filter((r) => r.vehicleId === id).forEach((r) => deleteStoredImage(r.receiptUri));
          d.parking.filter((p) => p.vehicleId === id).forEach((p) => deleteStoredImage(p.photoUri));
          const vehicles = d.vehicles.filter((v) => v.id !== id);
          return {
            ...d,
            vehicles,
            docs: d.docs.filter((x) => x.vehicleId !== id),
            maintenance: d.maintenance.filter((x) => x.vehicleId !== id),
            fuel: d.fuel.filter((x) => x.vehicleId !== id),
            parking: d.parking.filter((x) => x.vehicleId !== id),
            settings: {
              ...d.settings,
              activeVehicleId: d.settings.activeVehicleId === id ? vehicles[0]?.id : d.settings.activeVehicleId,
            },
          };
        }),
      saveDoc: (input) =>
        update((d) => ({ ...d, docs: upsert(d.docs, { ...input, id: input.id ?? uid() }) })),
      deleteDoc: (id) => update((d) => ({ ...d, docs: d.docs.filter((x) => x.id !== id) })),
      saveMaintenance: (input) =>
        update((d) => {
          const prev = input.id ? d.maintenance.find((x) => x.id === input.id) : undefined;
          const next = { ...d, maintenance: upsert(d.maintenance, { ...input, id: input.id ?? uid() }) };
          const settled = { ...next, vehicles: settleKm(next, input.vehicleId, prev?.km) };
          return { ...settled, vehicles: bumpKm(settled.vehicles, input.vehicleId, input.km) };
        }),
      deleteMaintenance: (id) =>
        update((d) => {
          const prev = d.maintenance.find((x) => x.id === id);
          const next = { ...d, maintenance: d.maintenance.filter((x) => x.id !== id) };
          return prev ? { ...next, vehicles: settleKm(next, prev.vehicleId, prev.km) } : next;
        }),
      saveFuel: (input) =>
        update((d) => {
          const prev = input.id ? d.fuel.find((x) => x.id === input.id) : undefined;
          if (prev?.receiptUri && prev.receiptUri !== input.receiptUri) deleteStoredImage(prev.receiptUri);
          const vehicle = d.vehicles.find((v) => v.id === input.vehicleId);
          // Opet LPG fiyatı yayınlamadığından LPG fiyatı son alımdan alınır; benzin/dizel canlı fiyattır
          const key = vehicle ? priceKeyFor(vehicle.fuelType) : undefined;
          const fuelPrices =
            key === 'lpg' && input.date >= (d.settings.fuelPrices.lpgDate ?? '')
              ? { ...d.settings.fuelPrices, lpg: input.pricePerLiter, lpgDate: input.date }
              : d.settings.fuelPrices;
          const next = { ...d, fuel: upsert(d.fuel, { ...input, id: input.id ?? uid() }) };
          return {
            ...next,
            vehicles: bumpKm(settleKm(next, input.vehicleId, prev?.km), input.vehicleId, input.km),
            settings: { ...d.settings, fuelPrices },
          };
        }),
      deleteFuel: (id) =>
        update((d) => {
          const prev = d.fuel.find((x) => x.id === id);
          deleteStoredImage(prev?.receiptUri);
          const next = { ...d, fuel: d.fuel.filter((x) => x.id !== id) };
          return prev ? { ...next, vehicles: settleKm(next, prev.vehicleId, prev.km) } : next;
        }),
      saveParking: (p) =>
        update((d) => {
          const prev = d.parking.find((x) => x.vehicleId === p.vehicleId);
          if (prev?.photoUri && prev.photoUri !== p.photoUri) deleteStoredImage(prev.photoUri);
          return { ...d, parking: [...d.parking.filter((x) => x.vehicleId !== p.vehicleId), p] };
        }),
      clearParking: (vehicleId) =>
        update((d) => {
          deleteStoredImage(d.parking.find((x) => x.vehicleId === vehicleId)?.photoUri);
          return { ...d, parking: d.parking.filter((x) => x.vehicleId !== vehicleId) };
        }),
      updateSettings: (patch) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
      updateFuelPrices: (p) =>
        update((d) => ({ ...d, settings: { ...d.settings, fuelPrices: { ...d.settings.fuelPrices, ...p } } })),
      resetAll: async () => {
        data.fuel.forEach((r) => deleteStoredImage(r.receiptUri));
        data.parking.forEach((p) => deleteStoredImage(p.photoUri));
        await AsyncStorage.removeItem(STORAGE_KEY);
        setData(DEFAULT_DATA);
      },
      refreshFuelPrices,
    };
  }, [data, ready, update, refreshFuelPrices]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore, StoreProvider içinde kullanılmalı');
  return s;
}
