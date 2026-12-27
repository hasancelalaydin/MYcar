import { DEFAULT_DATA } from '../data';
import type { AppData, FuelRecord, MaintenanceRecord, Vehicle } from '../types';
import { MAX_KM, odometerError, suspiciousJumpFrom } from '../validation';

const vehicle: Vehicle = {
  id: 'v1',
  kind: 'otomobil',
  brand: 'Fiat',
  model: 'Egea',
  bodyType: 'Sedan',
  year: 2020,
  plate: '34 ABC 123',
  km: 10000,
  fuelType: 'benzin',
  createdAt: new Date(2026, 0, 1, 9).toISOString(),
};

const fuel = (id: string, date: string, km: number): FuelRecord => ({ id, vehicleId: 'v1', date, km, liters: 40, pricePerLiter: 50, total: 2000 });
const service = (id: string, date: string, km: number): MaintenanceRecord => ({ id, vehicleId: 'v1', date, km, category: 'yag', title: 'Yağ', cost: 1000 });

const data = (over: Partial<AppData> = {}): AppData => ({ ...DEFAULT_DATA, vehicles: [vehicle], ...over });

beforeAll(() => {
  jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) });
});

afterAll(() => {
  jest.useRealTimers();
});

describe('odometerError', () => {
  const d = data({ fuel: [fuel('a', '2026-03-01', 11000)], maintenance: [service('b', '2026-06-01', 13000)] });

  it('tutarlı km’yi kabul eder', () => {
    expect(odometerError(d, vehicle, '2026-04-01', 12000)).toBeUndefined();
  });

  it('önceki kayıttan düşük km’yi reddeder', () => {
    expect(odometerError(d, vehicle, '2026-04-01', 10500)).toContain('geriye gidemez');
  });

  it('sonraki kayıttan yüksek km’yi reddeder', () => {
    expect(odometerError(d, vehicle, '2026-04-01', 14000)).toContain('13.000');
  });

  it('düzenlenen kaydın kendisiyle karşılaştırmaz', () => {
    expect(odometerError(d, vehicle, '2026-03-02', 10900, 'a')).toBeUndefined();
  });

  it('yakıt ve bakım kayıtlarını birlikte denetler', () => {
    expect(odometerError(d, vehicle, '2026-07-01', 12500)).toContain('01.06.2026');
  });

  it('bugünkü kayıt aracın km’sinin altına inemez', () => {
    expect(odometerError(data(), vehicle, '2026-11-15', 9000)).toContain('10.000');
  });

  it('araç eklenmeden önceki geçmiş kayda izin verir', () => {
    expect(odometerError(data(), vehicle, '2025-05-01', 9000)).toBeUndefined();
  });

  it('üst sınırı aşan km’yi reddeder', () => {
    expect(odometerError(data(), vehicle, '2026-11-15', MAX_KM + 1)).toBeDefined();
  });
});

describe('suspiciousJumpFrom', () => {
  const d = data({ fuel: [fuel('a', '2026-11-14', 10500)] });

  it('fazladan sıfırı yakalar', () => {
    expect(suspiciousJumpFrom(d, vehicle, '2026-11-15', 105000)).toBe(10500);
  });

  it('olağan kullanımda uyarmaz', () => {
    expect(suspiciousJumpFrom(d, vehicle, '2026-11-15', 11000)).toBeUndefined();
  });

  it('uzun aralıkta büyük farkı olağan sayar', () => {
    const old = data({ fuel: [fuel('a', '2026-01-10', 10500)] });
    expect(suspiciousJumpFrom(old, vehicle, '2026-11-15', 40000)).toBeUndefined();
  });

  it('hiç kayıt yokken aracın km’sini baz alır', () => {
    expect(suspiciousJumpFrom(data(), vehicle, '2026-01-02', 100000)).toBe(10000);
  });

  it('düzenlenen kaydı baz almaz', () => {
    expect(suspiciousJumpFrom(d, vehicle, '2026-11-14', 10600, 'a')).toBeUndefined();
  });
});
