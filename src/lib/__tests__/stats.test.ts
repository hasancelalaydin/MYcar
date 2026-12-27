import { linearRegression, median, OUTLIER_Z, robustZScores } from '../ai/stats';
import { predictDateForKm, usageModel } from '../ai/usage';
import { daysUntil } from '../date';
import { daysAgo, fuel, makeData, makeVehicle } from './fixtures';

describe('doğrusal regresyon', () => {
  it('kusursuz doğruda eğim, kesişim ve R² doğru bulunur', () => {
    const m = linearRegression([0, 1, 2, 3], [5, 7, 9, 11])!;
    expect(m.slope).toBeCloseTo(2);
    expect(m.intercept).toBeCloseTo(5);
    expect(m.r2).toBeCloseTo(1);
  });

  it('gürültülü veride R² 1’den küçüktür', () => {
    const m = linearRegression([0, 1, 2, 3, 4], [0, 2, 1, 4, 3])!;
    expect(m.r2).toBeGreaterThan(0);
    expect(m.r2).toBeLessThan(1);
  });

  it('tek nokta veya aynı x değerleriyle model kurulmaz', () => {
    expect(linearRegression([1], [1])).toBeUndefined();
    expect(linearRegression([2, 2, 2], [1, 2, 3])).toBeUndefined();
  });
});

describe('medyan ve sağlam z-skoru', () => {
  it.each([
    [[3, 1, 2], 2],
    [[4, 1, 3, 2], 2.5],
    [[7], 7],
  ])('median(%p) = %p', (values, expected) => {
    expect(median(values)).toBe(expected);
  });

  it('boş dizide medyan NaN', () => {
    expect(median([])).toBeNaN();
  });

  it('tek bir uç değer eşiği aşar, diğerleri aşmaz', () => {
    const z = robustZScores([6, 6.2, 5.9, 6.1, 6.0, 17.9]);
    expect(Math.abs(z[5])).toBeGreaterThan(OUTLIER_Z);
    expect(z.slice(0, 5).every((x) => Math.abs(x) < OUTLIER_Z)).toBe(true);
  });

  it('diğer kayıtlar birebir aynıyken de hatalı kayıt yakalanır', () => {
    const z = robustZScores([6.5, 6.5, 6.5, 14.6, 6.5, 6.5]);
    expect(Math.abs(z[3])).toBeGreaterThan(OUTLIER_Z);
  });

  it('çok düzenli kayıtlarda küçük fark aykırı sayılmaz', () => {
    const z = robustZScores([6.5, 6.51, 6.49, 6.5, 6.5, 6.7]);
    expect(z.every((x) => Math.abs(x) < OUTLIER_Z)).toBe(true);
  });

  it('tüm değerler aynıysa z-skoru 0', () => {
    expect(robustZScores([5, 5, 5])).toEqual([0, 0, 0]);
  });
});

describe('kullanım modeli (günlük km öğrenimi)', () => {
  const data = makeData({
    fuel: [fuel(50000, 30, daysAgo(60)), fuel(51260, 30, daysAgo(30)), fuel(52520, 30, daysAgo(0))],
  });
  const vehicle = makeVehicle();

  it('günde 42 km kullanım öğrenilir', () => {
    const m = usageModel(data, vehicle)!;
    expect(m.kmPerDay).toBeCloseTo(42, 0);
    expect(m.r2).toBeGreaterThan(0.99);
    expect(m.reliable).toBe(true);
  });

  it('hedef km’ye ulaşma tarihi tahmin edilir', () => {
    const m = usageModel(data, vehicle)!;
    const iso = predictDateForKm(m, 52520 + 420)!;
    expect(daysUntil(iso)).toBeGreaterThanOrEqual(9);
    expect(daysUntil(iso)).toBeLessThanOrEqual(11);
  });

  it('veri yetersizse model kurulmaz', () => {
    expect(usageModel(makeData({ fuel: [fuel(50000, 30, daysAgo(3))] }), vehicle)).toBeUndefined();
    expect(usageModel(makeData({ fuel: [fuel(50000, 30, daysAgo(3)), fuel(50100, 30, daysAgo(1))] }), vehicle)).toBeUndefined();
  });
});
