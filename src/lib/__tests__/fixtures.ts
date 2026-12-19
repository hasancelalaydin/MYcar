// Testlerde kullanılan örnek veri üreticileri.
import { addDays, todayISO } from '../date';
import type { AppData, FuelRecord, MaintenanceRecord, Vehicle } from '../types';

export const daysAgo = (n: number) => addDays(todayISO(), -n);

export function makeVehicle(over: Partial<Vehicle> = {}): Vehicle {
  return {
    id: 'v1',
    brand: 'Fiat',
    model: 'Egea',
    bodyType: 'Sedan',
    year: 2020,
    plate: '34 ABC 123',
    km: 50000,
    fuelType: 'benzin',
    createdAt: '2026-10-01T10:00:00.000Z',
    ...over,
  };
}

export function makeData(over: Partial<AppData> = {}): AppData {
  return {
    version: 1,
    vehicles: [makeVehicle()],
    docs: [],
    maintenance: [],
    fuel: [],
    parking: [],
    settings: { userName: '', notifyDaysBefore: [30, 7, 3, 1], fuelProvince: 934, fuelPrices: {} },
    ...over,
  };
}

let n = 0;
export function fuel(km: number, liters: number, date: string, vehicleId = 'v1', price = 45): FuelRecord {
  return { id: `f${++n}`, vehicleId, date, km, liters, pricePerLiter: price, total: liters * price, fullTank: true };
}

export function maint(over: Partial<MaintenanceRecord> & Pick<MaintenanceRecord, 'category' | 'km' | 'date'>): MaintenanceRecord {
  return { id: `m${++n}`, vehicleId: 'v1', title: 'Bakım', cost: 1000, ...over };
}
