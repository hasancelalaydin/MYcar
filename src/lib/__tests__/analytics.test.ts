import {
  analyze,
  averageConsumption,
  consumptionOutliers,
  consumptionSegments,
  currentKm,
  maintenanceDue,
  monthlySpend,
} from '../analytics';
import { todayISO } from '../date';
import { daysAgo, fuel, maint, makeData, makeVehicle } from './fixtures';

describe('tüketim hesabı (Denklem 1)', () => {
  it('ilk alım hesaba katılmaz, her aralıkta sonraki alımın litresi kullanılır', () => {
    const seg = consumptionSegments([fuel(10000, 40, '2026-10-01'), fuel(10500, 30, '2026-10-10'), fuel(11000, 35, '2026-10-20')]);
    expect(seg).toHaveLength(2);
    expect(seg[0].per100).toBeCloseTo(6);
    expect(seg[1].per100).toBeCloseTo(7);
  });

  it('ortalama, toplam litrenin toplam mesafeye bölünmesidir', () => {
    const seg = consumptionSegments([fuel(10000, 40, '2026-10-01'), fuel(10500, 30, '2026-10-10'), fuel(11000, 35, '2026-10-20')]);
    expect(averageConsumption(seg)).toBeCloseTo(6.5);
  });

  it('kayıtlar sırasız girilse de km sırasına göre hesaplanır', () => {
    const seg = consumptionSegments([fuel(11000, 35, '2026-10-20'), fuel(10000, 40, '2026-10-01'), fuel(10500, 30, '2026-10-10')]);
    expect(seg.map((s) => s.toKm)).toEqual([10500, 11000]);
  });

  it('aynı km ile girilen kayıt atlanır', () => {
    expect(consumptionSegments([fuel(10000, 40, '2026-10-01'), fuel(10000, 30, '2026-10-02')])).toHaveLength(0);
  });

  it('gerçekçi olmayan tüketim (yanlış km) analize katılmaz', () => {
    expect(consumptionSegments([fuel(10000, 40, '2026-10-01'), fuel(10050, 40, '2026-10-02')])).toHaveLength(0);
  });

  it('tek kayıtla ortalama hesaplanamaz', () => {
    expect(averageConsumption(consumptionSegments([fuel(10000, 40, '2026-10-01')]))).toBeUndefined();
  });
});

describe('anomali tespiti (sağlam z-skoru)', () => {
  const normal = [6.1, 6.3, 5.9, 6.2, 6.0];
  const build = (values: number[]) => {
    let km = 10000;
    const recs = [fuel(km, 40, '2026-01-01')];
    values.forEach((v, i) => {
      km += 500;
      recs.push(fuel(km, (v * 500) / 100, `2026-02-${String(i + 1).padStart(2, '0')}`));
    });
    return consumptionSegments(recs);
  };

  it('normal değerlerde anomali yok', () => {
    expect(consumptionOutliers(build(normal)).size).toBe(0);
  });

  it('17,9 L/100 km olağan dışı bulunur', () => {
    const seg = build([...normal, 17.9]);
    const out = consumptionOutliers(seg);
    expect(out.size).toBe(1);
    expect([...out][0].per100).toBeCloseTo(17.9);
  });

  it('5 aralıktan az veride anomali aranmaz', () => {
    expect(consumptionOutliers(build([6, 6, 18])).size).toBe(0);
  });
});

describe('kilometre ve harcama', () => {
  it('güncel km, araç ve kayıtların en büyüğüdür', () => {
    const v = makeVehicle({ km: 50000 });
    const data = makeData({ fuel: [fuel(50500, 30, daysAgo(3))], maintenance: [maint({ category: 'yag', km: 51000, date: daysAgo(1) })] });
    expect(currentKm(v, data)).toBe(51000);
  });

  it('başka aracın kaydı km hesabına karışmaz', () => {
    const data = makeData({ fuel: [fuel(90000, 30, daysAgo(3), 'v2')] });
    expect(currentKm(makeVehicle(), data)).toBe(50000);
  });

  it('aylık harcama yakıt ve bakımı ayrı toplar', () => {
    const today = todayISO();
    const data = makeData({
      fuel: [fuel(50100, 20, today, 'v1', 50), fuel(50400, 20, today, 'v1', 50)],
      maintenance: [maint({ category: 'yag', km: 50200, date: today, cost: 3000 })],
    });
    const months = monthlySpend(data, 'v1', 6);
    expect(months).toHaveLength(6);
    expect(months[5]).toEqual({ key: today.slice(0, 7), fuel: 2000, maintenance: 3000 });
  });
});

describe('bakım hatırlatma durumu', () => {
  it.each([
    [51000, 'iyi'],
    [59500, 'yaklasti'],
    [60500, 'gecti'],
  ])('araç %i km iken 60.000 km hedefli yağ bakımı: %s', (km, status) => {
    const data = makeData({ maintenance: [maint({ category: 'yag', km: 50000, date: daysAgo(30), nextKm: 60000 })] });
    const due = maintenanceDue(data, makeVehicle({ km }));
    expect(due[0].status).toBe(status);
  });

  it('tarihi geçen bakım "geçti" olur', () => {
    const data = makeData({ maintenance: [maint({ category: 'aku', km: 40000, date: daysAgo(400), nextDate: daysAgo(5) })] });
    expect(maintenanceDue(data, makeVehicle())[0].status).toBe('gecti');
  });

  it('30 günden az kalan bakım "yaklaştı" olur', () => {
    const data = makeData({ maintenance: [maint({ category: 'aku', km: 40000, date: daysAgo(300), nextDate: daysAgo(-10) })] });
    expect(maintenanceDue(data, makeVehicle())[0].status).toBe('yaklasti');
  });

  it('en son kayıtta hedef yoksa eski kaydın hedefi hatırlatılmaz', () => {
    const data = makeData({
      maintenance: [
        maint({ category: 'yag', km: 30000, date: daysAgo(400), nextKm: 40000 }),
        maint({ category: 'yag', km: 45000, date: daysAgo(10) }),
      ],
    });
    expect(maintenanceDue(data, makeVehicle())).toHaveLength(0);
  });
});

describe('akıllı analiz önerileri', () => {
  const titles = (data: ReturnType<typeof makeData>) => analyze(data, makeVehicle()).insights.map((i) => i.title);

  it('son dolumda %15 üzeri artış uyarı verir (Denklem 2)', () => {
    const data = makeData({
      fuel: [fuel(10000, 40, daysAgo(40)), fuel(10500, 30, daysAgo(30)), fuel(11000, 30, daysAgo(20)), fuel(11500, 40, daysAgo(10))],
    });
    expect(titles(data).some((t) => /Yakıt tüketimi %\d+ arttı/.test(t))).toBe(true);
  });

  it('tüketim %10 üzeri düşerse olumlu geri bildirim verilir', () => {
    const data = makeData({
      fuel: [fuel(10000, 40, daysAgo(40)), fuel(10500, 35, daysAgo(30)), fuel(11000, 35, daysAgo(20)), fuel(11500, 25, daysAgo(10))],
    });
    expect(titles(data)).toContain('Tüketimin düştü, harika!');
  });

  it('km farkı olmayan kayıtlarda kullanıcı uyarılır', () => {
    const data = makeData({ fuel: [fuel(10000, 40, daysAgo(5)), fuel(10000, 30, daysAgo(2))] });
    expect(titles(data)).toContain('Kayıtlardan tüketim hesaplanamadı');
  });

  it('tek kayıtta bir kayıt daha istenir', () => {
    expect(titles(makeData({ fuel: [fuel(10000, 40, daysAgo(5))] }))).toContain('Tüketim hesabı için bir kayıt daha gerekli');
  });

  it('plansız onarım payı %30 üzerindeyse uyarı verilir', () => {
    const data = makeData({
      fuel: [fuel(10000, 20, daysAgo(40), 'v1', 50)],
      maintenance: [maint({ category: 'onarim', km: 10100, date: daysAgo(20), cost: 5000 })],
    });
    expect(titles(data)).toContain('Arıza masrafların yüksek');
  });

  it('km başı maliyete ilk depo katılmaz (o yakıt kayıttan önceki yolda harcandı)', () => {
    const data = makeData({ fuel: [fuel(10000, 40, daysAgo(60), 'v1', 50), fuel(11000, 50, daysAgo(10), 'v1', 50)] });
    expect(analyze(data, makeVehicle()).costPerKm).toBeCloseTo(2500 / 1000);
  });
});
