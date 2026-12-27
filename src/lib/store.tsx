import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { DEFAULT_DATA, migrate } from './data';
import { notify } from './dialog';
import { deleteStoredImage, relocateImage } from './files';
import { fetchFuelPrices, REFRESH_MS } from './fuelPrices';
import { uid } from './format';
import { priceKeyFor } from './knowledge';
import type { LivePrices } from './opet';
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

/** Uygulama güncellenince telefonda klasör yolu değişebilir; kayıtlı görsel adresleri güncel klasöre taşınır. */
function relocateImages(d: AppData): AppData {
  return {
    ...d,
    vehicles: d.vehicles.map((v) => (v.photoUri ? { ...v, photoUri: relocateImage(v.photoUri) } : v)),
    fuel: d.fuel.map((r) => (r.receiptUri ? { ...r, receiptUri: relocateImage(r.receiptUri) } : r)),
    parking: d.parking.map((x) => (x.photoUri ? { ...x, photoUri: relocateImage(x.photoUri) } : x)),
  };
}

const Ctx = createContext<Store | null>(null);

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const i = list.findIndex((x) => x.id === item.id);
  if (i === -1) return [...list, item];
  const copy = [...list];
  copy[i] = item;
  return copy;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(DEFAULT_DATA);
  const [ready, setReady] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Henüz diske yazılmamış son veri */
  const unsaved = useRef<AppData | null>(null);
  /** Veriler okunamadıysa boş veri, kayıtlı verinin üzerine yazılmasın */
  const canWrite = useRef(true);

  const flush = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const next = unsaved.current;
    unsaved.current = null;
    if (!next || !canWrite.current) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch((e) => {
      console.warn('Kaydedilemedi', e);
      notify('Kaydedilemedi', 'Son değişiklikler cihaza yazılamadı. Depolama alanını kontrol et.');
    });
  }, []);

  useEffect(() => {
    (async () => {
      let raw: string | null = null;
      try {
        raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setData(relocateImages(migrate(JSON.parse(raw))));
      } catch (e) {
        console.warn('Veriler okunamadı', e);
        // Bozuk içerik yedeklenir; depo hiç okunamadıysa bu oturumda üzerine yazılmaz
        if (raw) await AsyncStorage.setItem(`${STORAGE_KEY}/bozuk`, raw).catch(() => {});
        else canWrite.current = false;
      } finally {
        setReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!ready) return;
    unsaved.current = data;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, 150);
    syncNotifications(data);
  }, [data, ready, flush]);

  // Uygulama kapatılırken bekleyen kayıt kaybolmasın
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') flush();
    });
    return () => sub.remove();
  }, [flush]);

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
    let stale = false;
    const run = () => {
      // Şehir değiştiyse eski şehrin geç gelen yanıtı yok sayılır
      fetchFuelPrices(province).then((p) => {
        if (!stale) applyPrices(p);
      });
    };
    const first = setTimeout(run, 0);
    const timer = setInterval(run, REFRESH_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && Date.now() - lastFetch.current > 5 * 60 * 1000) run();
    });
    return () => {
      stale = true;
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
        if (existing?.photoUri !== vehicle.photoUri) deleteStoredImage(existing?.photoUri);
        update((d) => ({
          ...d,
          vehicles: upsert(d.vehicles, vehicle),
          settings: existing ? d.settings : { ...d.settings, activeVehicleId: vehicle.id },
        }));
        return vehicle;
      },
      deleteVehicle: (id) =>
        update((d) => {
          deleteStoredImage(d.vehicles.find((v) => v.id === id)?.photoUri);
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
        update((d) => ({ ...d, maintenance: upsert(d.maintenance, { ...input, id: input.id ?? uid() }) })),
      deleteMaintenance: (id) => update((d) => ({ ...d, maintenance: d.maintenance.filter((x) => x.id !== id) })),
      saveFuel: (input) =>
        update((d) => {
          const prev = input.id ? d.fuel.find((x) => x.id === input.id) : undefined;
          if (prev?.receiptUri && prev.receiptUri !== input.receiptUri) deleteStoredImage(prev.receiptUri);
          const vehicle = d.vehicles.find((v) => v.id === input.vehicleId);
          // Opet LPG fiyatı yayınlamadığından LPG fiyatı son alımdan alınır; benzin/dizel canlı fiyattır
          const key = vehicle ? priceKeyFor(vehicle.fuelType) : undefined;
          const fuelPrices =
            key === 'lpg' && input.date >= (d.settings.fuelPrices.lpgDate ?? '')
              ? { ...d.settings.fuelPrices, lpg: input.pricePerLiter, lpgDate: input.date, lpgManual: undefined }
              : d.settings.fuelPrices;
          return {
            ...d,
            fuel: upsert(d.fuel, { ...input, id: input.id ?? uid() }),
            settings: { ...d.settings, fuelPrices },
          };
        }),
      deleteFuel: (id) =>
        update((d) => {
          deleteStoredImage(d.fuel.find((x) => x.id === id)?.receiptUri);
          return { ...d, fuel: d.fuel.filter((x) => x.id !== id) };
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
        data.vehicles.forEach((v) => deleteStoredImage(v.photoUri));
        data.fuel.forEach((r) => deleteStoredImage(r.receiptUri));
        data.parking.forEach((p) => deleteStoredImage(p.photoUri));
        await AsyncStorage.removeItem(STORAGE_KEY);
        setData(DEFAULT_DATA);
        // Şehir değişmediyse yenileme tetiklenmez; fiyatlar hemen geri gelsin
        fetchFuelPrices(DEFAULT_DATA.settings.fuelProvince).then(applyPrices);
      },
      refreshFuelPrices,
    };
  }, [data, ready, update, refreshFuelPrices, applyPrices]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore, StoreProvider içinde kullanılmalı');
  return s;
}
