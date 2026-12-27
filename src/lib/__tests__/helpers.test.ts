import { findModel, fitToModel, hasOlderYears, searchCatalog, yearOptions } from '../catalog';
import { DEFAULT_DATA, migrate } from '../data';
import { addMonths, addYears, daysBetween, relativeDays } from '../date';
import { formatMoney, formatNumber, isValidPlate, normalizePlate, parseNumber } from '../format';

describe('parseNumber', () => {
  it('Türkçe ve İngilizce girişleri okur', () => {
    expect(parseNumber('1.250,50')).toBe(1250.5);
    expect(parseNumber('1250.5')).toBe(1250.5);
    expect(parseNumber('85.400')).toBe(85400);
    expect(parseNumber('1.250.000')).toBe(1250000);
    expect(parseNumber('42,5')).toBe(42.5);
    expect(parseNumber('12 km')).toBe(12);
    expect(parseNumber('2.500 ₺')).toBe(2500);
  });

  it('geçersiz girişte sonuç vermez', () => {
    expect(parseNumber('')).toBeUndefined();
    expect(parseNumber('   ')).toBeUndefined();
    expect(parseNumber('abc')).toBeUndefined();
  });

  it('sıfırı kabul eder', () => {
    expect(parseNumber('0')).toBe(0);
  });
});

describe('sayı biçimi', () => {
  it('Türkçe ayraç kullanır', () => {
    expect(formatNumber(1234.5, 2)).toBe('1.234,50');
    expect(formatMoney(2500)).toBe('2.500 ₺');
  });

  it('geçersiz sayıda çökmez', () => {
    expect(formatNumber(NaN)).toBe('—');
    expect(formatMoney(Infinity)).toBe('—');
  });
});

describe('plaka', () => {
  it('geçerli plakaları tanır', () => {
    expect(isValidPlate('34 ABC 123')).toBe(true);
    expect(isValidPlate('34abc123')).toBe(true);
    expect(isValidPlate('06 A 12345')).toBe(true);
  });

  it('geçersiz plakaları reddeder', () => {
    expect(isValidPlate('')).toBe(false);
    expect(isValidPlate('99 ABC 123')).toBe(false);
    expect(isValidPlate('00 ABC 123')).toBe(false);
    expect(isValidPlate('ABC 123')).toBe(false);
  });

  it('standart biçime getirir', () => {
    expect(normalizePlate('34abc123')).toBe('34 ABC 123');
  });
});

describe('tarih', () => {
  it('ay sonunda taşmaz', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
  });

  it('artık gün yıl eklenince korunur', () => {
    expect(addYears('2024-02-29', 1)).toBe('2025-02-28');
  });

  it('gün farkını hesaplar', () => {
    expect(daysBetween('2026-11-01', '2026-11-04')).toBe(3);
    expect(daysBetween('2026-11-04', '2026-11-01')).toBe(-3);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
  });

  it('kalan günü doğal yazar', () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 15, 12) });
    expect(relativeDays('2026-11-15')).toBe('Bugün');
    expect(relativeDays('2026-11-16')).toBe('Yarın');
    expect(relativeDays('2026-11-20')).toBe('5 gün kaldı');
    expect(relativeDays('2026-11-14')).toBe('Dün bitti');
    expect(relativeDays('2026-11-10')).toBe('5 gün geçti');
    jest.useRealTimers();
  });
});

describe('searchCatalog', () => {
  it('araç türüne göre arar', () => {
    expect(searchCatalog('NMAX', 'motosiklet').length).toBeGreaterThan(0);
    expect(searchCatalog('NMAX', 'otomobil')).toEqual([]);
    expect(searchCatalog('Egea', 'motosiklet')).toEqual([]);
    expect(searchCatalog('Egea').length).toBeGreaterThan(0);
  });

  it('Honda iki listede de ayrı modellerle çıkar', () => {
    expect(searchCatalog('Honda', 'otomobil').map((h) => h.model)).toContain('Civic');
    expect(searchCatalog('Honda', 'motosiklet').map((h) => h.model)).toContain('PCX 125');
  });

  it('Türkçe karakterden ve aksandan etkilenmez', () => {
    expect(searchCatalog('tenere', 'motosiklet').map((h) => h.model)).toContain('Ténéré 700');
    expect(searchCatalog('çita', 'motosiklet').map((h) => h.model)).toContain('Çita 100');
    expect(searchCatalog('cita', 'motosiklet').map((h) => h.model)).toContain('Çita 100');
  });

  it('boş aramada önce sık görülen modelleri verir', () => {
    expect(searchCatalog('').slice(0, 2).map((h) => h.model)).toEqual(['Egea', 'Clio']);
    expect(searchCatalog('', 'motosiklet').slice(0, 8).every((h) => h.brand)).toBe(true);
    expect(searchCatalog('', 'motosiklet').length).toBeGreaterThan(1000);
  });

  it('adı aramayla başlayan model üstte çıkar', () => {
    expect(searchCatalog('t10')[0].brand).toBe('Togg');
  });

  it('otomobil ve motosiklet listesinde ağır vasıta yoktur', () => {
    for (const brand of ['Scania', 'Temsa', 'Karsan', 'Claas']) expect(searchCatalog(brand)).toEqual([]);
    expect(searchCatalog('ATV', 'motosiklet').filter((h) => /\bATV\b/.test(h.model))).toEqual([]);
  });
});

describe('katalog verisi', () => {
  const car = (brand: string, model: string) => findModel(brand, model, 'otomobil')!;
  const moto = (brand: string, model: string) => findModel(brand, model, 'motosiklet')!;

  it('her modelin en az bir yakıtı vardır ve kayıtlar tekildir', () => {
    for (const kind of ['otomobil', 'motosiklet'] as const) {
      const all = searchCatalog('', kind);
      expect(all.every((h) => h.fuels.length > 0)).toBe(true);
      expect(new Set(all.map((h) => `${h.brand}/${h.model}`)).size).toBe(all.length);
    }
  });

  it('elektrikli sürümü olmayan modellerde elektrik seçeneği yoktur', () => {
    for (const [brand, model] of [['Renault', 'Clio'], ['Toyota', 'Corolla'], ['Fiat', 'Egea'], ['Volkswagen', 'Golf'], ['Audi', 'A5'], ['Audi', 'Q7']]) {
      expect(car(brand, model).fuels).not.toContain('elektrik');
    }
  });

  it('yalnız elektrikli modeller tek seçenek sunar', () => {
    for (const [brand, model] of [['Tesla', 'Model Y'], ['Togg', 'T10X'], ['Togg', 'T10F'], ['BYD', 'Atto 3'], ['Alpine', 'A290'], ['DS', 'N°8']]) {
      expect(car(brand, model).fuels).toEqual(['elektrik']);
    }
    expect(moto('Volta', 'VS4').fuels).toEqual(['elektrik']);
  });

  it('hem hibrit hem elektrikli modelleri ayırır', () => {
    expect(car('BYD', 'Seal U').fuels).toEqual(['hibrit', 'elektrik']);
    expect(car('Kia', 'Niro').fuels).toEqual(['hibrit', 'elektrik']);
  });

  it('motor kısaltmalarından yakıtı tanır', () => {
    expect(car('Fiat', 'Egea').fuels).toEqual(expect.arrayContaining(['benzin', 'dizel', 'lpg', 'hibrit']));
    expect(car('Mazda', 'CX-5').fuels).toContain('dizel');
    expect(car('Isuzu', 'D-Max').fuels).toEqual(['dizel']);
  });

  it('benzinli motosikleti markasından dolayı elektrikli saymaz', () => {
    expect(moto('Revolt', 'RS7 125').fuels).toEqual(['benzin']);
    expect(moto('Volta', 'Demon GR250R 250').fuels).toEqual(['benzin']);
  });
});

describe('model seçimi', () => {
  const tesla = findModel('Tesla', 'Model Y', 'otomobil')!;
  const clio = findModel('Renault', 'Clio', 'otomobil')!;
  const linea = findModel('Fiat', 'Linea', 'otomobil')!;
  const togg = findModel('Togg', 'T10X', 'otomobil')!;

  it('Tesla seçilip Clio’ya geçilince yakıt elektrik kalmaz', () => {
    const first = fitToModel(tesla, 'benzin', 2024);
    expect(first.fuelType).toBe('elektrik');
    expect(fitToModel(clio, first.fuelType, first.year).fuelType).toBe('benzin');
  });

  it('modelde geçerli yakıt korunur', () => {
    expect(fitToModel(clio, 'dizel', 2020)).toEqual({ fuelType: 'dizel', year: 2020 });
  });

  it('yılı modelin satıldığı aralığa çeker', () => {
    expect(fitToModel(linea, 'benzin', 2024).year).toBe(2017);
    expect(fitToModel(togg, 'elektrik', 2015).year).toBeGreaterThanOrEqual(2023);
  });

  it('yıl seçenekleri modele göre daralır', () => {
    const years = yearOptions(togg);
    expect(Math.min(...years)).toBe(2023);
    expect(Math.min(...yearOptions())).toBe(1990);
  });

  it('satışa çıkış yılı bilinmeyen modelde 1990 kendiliğinden önerilmez, istenirse açılır', () => {
    const pcx = findModel('Honda', 'PCX 125', 'motosiklet')!;
    expect(Math.min(...yearOptions(pcx))).toBe(2012);
    expect(hasOlderYears(pcx)).toBe(true);
    expect(Math.min(...yearOptions(pcx, true))).toBe(1990);
    expect(hasOlderYears(togg)).toBe(false);
    expect(hasOlderYears(findModel('BMW', 'CE 04', 'motosiklet'))).toBe(false);
  });
});

describe('migrate', () => {
  it('eski araca tür ekler, kaydı silmez', () => {
    const old = { vehicles: [{ id: 'v1', brand: 'Fiat' }], fuel: [{ id: 'f1' }], docs: [{ id: 'd1' }], maintenance: [{ id: 'm1' }], parking: [{ vehicleId: 'v1' }] };
    const out = migrate(old);
    expect(out.vehicles[0]).toMatchObject({ id: 'v1', brand: 'Fiat', kind: 'otomobil' });
    expect(out.fuel).toHaveLength(1);
    expect(out.docs).toHaveLength(1);
    expect(out.maintenance).toHaveLength(1);
    expect(out.parking).toHaveLength(1);
  });

  it('motosiklet türünü korur', () => {
    expect(migrate({ vehicles: [{ id: 'v1', kind: 'motosiklet' }] }).vehicles[0].kind).toBe('motosiklet');
  });

  it('ayarları varsayılanlarla birleştirir', () => {
    const out = migrate({ settings: { userName: 'Ali' } });
    expect(out.settings.userName).toBe('Ali');
    expect(out.settings.notifyDaysBefore).toEqual(DEFAULT_DATA.settings.notifyDaysBefore);
  });

  it('bozuk veride varsayılanı döner', () => {
    expect(migrate(null)).toBe(DEFAULT_DATA);
    expect(migrate('bozuk')).toBe(DEFAULT_DATA);
    expect(migrate({ vehicles: 'yanlış' }).vehicles).toEqual([]);
  });
});
