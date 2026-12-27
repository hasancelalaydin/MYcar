import { diagnose } from '../ai/diagnose';
import { analyze, consumptionStats, currentKm, fuelCostPerKm, highestRecordKm, kmLeftText, lastFuelRecord, maintenanceDue, monthlyAverage, statusLine, trendForecast, type Insight, type MonthBucket } from '../analytics';
import { parseDecimal, parseNumber } from '../format';
import { docDescription, DOC_INFO, energyWords, reminderTitle, seasonalTips, suggestNextService, templatesFor, templateForVehicle, vehicleIcon } from '../knowledge';
import type { Vehicle } from '../types';
import { MAX_KM, odometerError, suspiciousJumpFrom } from '../validation';
import { daysAgo, fuel, maint, makeData, makeVehicle } from './fixtures';

const ev = makeVehicle({ kind: 'otomobil', fuelType: 'elektrik', brand: 'Togg', model: 'T10X' });
const moto = makeVehicle({ kind: 'motosiklet', brand: 'Honda', model: 'PCX 125' });
const eMoto = makeVehicle({ kind: 'motosiklet', fuelType: 'elektrik' });
const month = (key: string, f: number, maintenance = 0): MonthBucket => ({ key, fuel: f, maintenance });

describe('sayı kutularına harf yazılamaz', () => {
  it.each(['abc', '12a5', 'k50000', '50 bin', '1e5', '--', '1,2,3'])('"%s" sayı kabul edilmez', (t) => {
    expect(parseNumber(t)).toBeUndefined();
  });
  it('litre ve fiyatta tek nokta ondalıktır', () => {
    expect(parseDecimal('45.123')).toBeCloseTo(45.123);
    expect(parseDecimal('45,12')).toBeCloseTo(45.12);
    expect(parseDecimal('abc')).toBeUndefined();
  });
});

describe('kilometre kontrolü', () => {
  const v = makeVehicle({ km: 50000 });
  const data = makeData({ vehicles: [v], fuel: [fuel(51000, 30, daysAgo(20)), fuel(52000, 30, daysAgo(5))] });
  it('önceki kayıttan düşük km reddedilir', () => {
    expect(odometerError(data, v, daysAgo(1), 40000)).toBeTruthy();
    expect(odometerError(data, v, daysAgo(1), 52500)).toBeUndefined();
  });
  it('akıl dışı büyüklük reddedilir', () => {
    expect(odometerError(data, v, daysAgo(1), MAX_KM + 1)).toBeTruthy();
  });
  it('fazladan sıfır yazılırsa sorulur', () => {
    expect(suspiciousJumpFrom(data, v, daysAgo(1), 525000)).toBeDefined();
    expect(suspiciousJumpFrom(data, v, daysAgo(1), 52500)).toBeUndefined();
  });
  it('güncel km kayıtlardan türetilir, kayıt silinince geri döner', () => {
    expect(highestRecordKm(data, 'v1')).toBe(52000);
    expect(currentKm(v, data)).toBe(52000);
    expect(currentKm(v, makeData({ vehicles: [v] }))).toBe(50000);
  });
});

describe('yakıt hesapları', () => {
  it('kısmi alımlar ortalamayı bozmaz', () => {
    const { average } = consumptionStats([fuel(10000, 40, daysAgo(40)), fuel(10200, 14, daysAgo(30)), fuel(10700, 35, daysAgo(20)), fuel(11000, 21, daysAgo(10))]);
    expect(average).toBeCloseTo(7);
  });
  it('km başı maliyet ilk alımı ve çok kısa yolu saymaz', () => {
    expect(fuelCostPerKm([fuel(10000, 40, daysAgo(30), 'v1', 50), fuel(11000, 60, daysAgo(10), 'v1', 50)])).toBeCloseTo(3);
    expect(fuelCostPerKm([fuel(10000, 40, daysAgo(30)), fuel(10100, 7, daysAgo(10))])).toBeUndefined();
  });
  it('sigorta, kasko ve bakım km başı maliyeti etkilemez', () => {
    const f = [fuel(10000, 40, daysAgo(60)), fuel(11000, 50, daysAgo(10))];
    const base = analyze(makeData({ fuel: f }), makeVehicle()).costPerKm;
    const docs = [{ id: 'd', vehicleId: 'v1', type: 'kasko' as const, expiryDate: '2030-01-01', cost: 40000 }];
    const maintenance = [maint({ category: 'lastik', km: 10500, date: daysAgo(30), cost: 25000 })];
    expect(analyze(makeData({ fuel: f, docs, maintenance }), makeVehicle()).costPerKm).toBe(base);
  });
  it('en son alım tarihe göre bulunur', () => {
    const last = fuel(10500, 30, daysAgo(1));
    expect(lastFuelRecord(makeData({ fuel: [fuel(10000, 40, daysAgo(9)), last] }), 'v1')).toBe(last);
  });
  it('aylık ortalama ve tahmin bitmemiş ayı saymaz', () => {
    const months = [month('2026-09', 1000), month('2026-10', 2000, 1000), month('2026-11', 90000)];
    expect(monthlyAverage(months)).toBe(2000);
    expect(trendForecast([month('2026-08', 1000), month('2026-09', 1000), month('2026-10', 1000), month('2026-11', 9)], '2026-11-02')).toBeCloseTo(1000);
  });
});

describe('bakım uyarıları', () => {
  it('yalnızca her türün son kaydına bakılır', () => {
    const data = makeData({ maintenance: [maint({ category: 'yag', km: 30000, date: daysAgo(400), nextKm: 40000 }), maint({ category: 'yag', km: 50000, date: daysAgo(5), nextKm: 60000 })] });
    const due = maintenanceDue(data, makeVehicle());
    expect(due).toHaveLength(1);
    expect(due[0].status).toBe('iyi');
  });
  it('tarih hedefi geçince uyarır', () => {
    const data = makeData({ maintenance: [maint({ category: 'yag', km: 50000, date: daysAgo(400), nextDate: daysAgo(3) })] });
    expect(maintenanceDue(data, makeVehicle())[0].status).toBe('gecti');
  });
  it('motosikletin 2.000 km aralığı kaydedilir kaydedilmez "yaklaştı" olmaz', () => {
    const at = (km: number) => maintenanceDue(makeData({ maintenance: [maint({ category: 'yag', km: 10000, date: daysAgo(5), nextKm: 12000 })] }), { ...moto, km })[0].status;
    expect(at(10000)).toBe('iyi');
    expect(at(11600)).toBe('yaklasti');
    expect(at(12000)).toBe('gecti');
  });
  it('kalan km doğru yazılır', () => {
    expect(kmLeftText(1200)).toBe('1.200 km kaldı');
    expect(kmLeftText(-300)).toBe('300 km geçti');
    expect(kmLeftText(0)).not.toMatch(/0 km/);
  });
  it('durum satırı en ciddi uyarıya göredir', () => {
    const i = (level: Insight['level']): Insight => ({ level, icon: 'bulb', title: '', body: '' });
    expect(statusLine([i('uyari'), i('kritik')])).not.toBe(statusLine([i('uyari')]));
    expect(statusLine([i('bilgi')])).toBe(statusLine([i('iyi')]));
  });
});

describe('elektrikli araç ve motosiklet', () => {
  const cats = (v: Vehicle) => templatesFor(v.fuelType, v.kind).map((t) => t.category);
  it('elektriklide yağ ve triger bakımı yoktur', () => {
    expect(cats(ev)).not.toEqual(expect.arrayContaining(['yag']));
    expect(cats(ev)).not.toContain('triger');
    expect(cats(eMoto)).not.toContain('yag');
    expect(templateForVehicle('periyodik', 'motosiklet', 'elektrik').tip).not.toMatch(/yağ/i);
  });
  it('motosiklette zincir vardır, triger yoktur', () => {
    expect(cats(moto)).toContain('zincir');
    expect(cats(moto)).not.toContain('triger');
  });
  it('motosiklet yağ bakımı daha sık önerilir', () => {
    expect(suggestNextService('yag', '2026-01-01', 10000, 'motosiklet').nextKm!).toBeLessThan(suggestNextService('yag', '2026-01-01', 10000).nextKm!);
  });
  it('şarj dili ve simgeler araca göredir', () => {
    expect(energyWords('elektrik').add).toBe('Şarj ekle');
    expect(energyWords('benzin').add).toBe('Yakıt ekle');
    expect(new Set([vehicleIcon(ev), vehicleIcon(moto), vehicleIcon(eMoto)]).size).toBe(3);
  });
  it('motosiklette kış lastiği ve antifriz önerilmez, her ay öneri metni doludur', () => {
    for (let m = 0; m < 12; m++)
      for (const v of [makeVehicle(), ev, moto, eMoto])
        for (const tip of seasonalTips(new Date(2026, m, 15), v)) {
          expect(tip.title && tip.body).toBeTruthy();
          if (v.kind === 'motosiklet') expect(`${tip.title} ${tip.body}`).not.toMatch(/antifriz|kış lastiği/i);
        }
  });
  it('hatırlatıcı metinleri doğrudur', () => {
    expect(docDescription('mtv', 'motosiklet')).toContain('silindir');
    expect(docDescription('mtv', 'otomobil')).toBe(DOC_INFO.mtv.description);
    expect(reminderTitle('trafik', 0)).toContain('bugün');
    expect(reminderTitle('mtv', 1)).toContain('yarın');
  });
});

describe('arıza asistanı araca göre cevap verir', () => {
  const ask = (t: string, v: Vehicle) => diagnose(t, makeData({ vehicles: [v] }), v);
  it.each([
    ['yağ lambası yandı', 'yag'],
    ['egzozdan duman çıkıyor', 'egzoz'],
    ['vites geçmiyor', 'sanziman'],
    ['triger kayışı ses yapıyor', 'kayis'],
  ])('elektriklide "%s" için "bu sistem aracında yok" denir', (t, id) => {
    const d = ask(t, ev);
    expect(d.understood).toBe(false);
    expect(d.notInVehicle?.id).toBe(id);
    expect(d.results).toHaveLength(0);
  });
  it('motosiklette klima için de aynısı geçerlidir', () => {
    expect(ask('klima çalışmıyor', moto).notInVehicle?.id).toBe('klima');
  });
  it.each(['araç şarj olmuyor', 'menzil çok düştü', 'gaza basınca çekmiyor'])('elektriklide "%s" batarya/şarj sonucunu verir', (t) => {
    expect(ask(t, ev).results[0].fault.id).toBe('batarya');
  });
  it('batarya sonucu benzinli araçta ve araç bilgisi yokken çıkmaz', () => {
    expect(ask('araç şarj olmuyor', makeVehicle()).results.map((r) => r.fault.id)).not.toContain('batarya');
    expect(diagnose('araç şarj olmuyor', makeData()).results.map((r) => r.fault.id)).not.toContain('batarya');
  });
  it('motosiklette direksiyon yerine gidon denir', () => {
    expect(ask('gidon titriyor', moto).results[0].fault.label).toContain('Gidon');
  });
  it.each([
    ['cam açılmıyor', 'Cam'],
    ['kapı kilitlenmiyor', 'Kapı'],
    ['silecekler çalışmıyor', 'Silecek'],
    ['el freni tutmuyor', 'El freni'],
    ['dizel partikül filtresi doldu', 'Dizel sistemi'],
  ])('motosiklette "%s" yazılınca araba cevabı verilmez', (text, part) => {
    const d = ask(text, moto);
    expect(d).toMatchObject({ understood: false, missingPart: part, results: [] });
  });
  it.each([
    ['gidon titriyor', 'Gidon'],
    ['sele yırtıldı', 'Sele'],
    ['batarya menzili düştü', 'Şarj sistemi'],
  ])('benzinli otomobilde "%s" yazılınca parça yok denir', (text, part) => {
    expect(ask(text, makeVehicle()).missingPart).toBe(part);
  });
  it('zincir otomobilde triger, motosiklette aktarmadır; elektrikli motosiklette de zincir vardır', () => {
    expect(ask('zincir gevşedi', makeVehicle()).results[0].fault.id).toBe('kayis');
    expect(ask('zincir gevşedi', moto).results[0].fault.id).toBe('sanziman');
    expect(ask('zincir gevşedi', { ...moto, fuelType: 'elektrik' }).results[0].fault.label).toBe('Zincir / kayış');
  });
  it('şanzıman sonucu otomobilde motosikletten söz etmez', () => {
    const f = ask('debriyaj kaçırıyor', makeVehicle()).results[0].fault;
    expect(f.label).not.toContain('zincir');
    expect(f.advice).not.toContain('Motosiklet');
  });
  it('kırmızı ışıkta durmak hararet sayılmaz', () => {
    expect(ask('kırmızı ışıkta beklerken motor stop etti', makeVehicle()).results[0].fault.id).toBe('atesleme');
  });
});
