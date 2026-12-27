// Cihaz üzerinde çalışan akıllı analiz: internet veya API anahtarı gerektirmez.
// Tahminler src/lib/ai altındaki makine öğrenmesi modellerinden gelir.

import { predictDateForKm, predictedText, usageModel, type UsageModel } from './ai/usage';
import { OUTLIER_Z, robustZScores } from './ai/stats';
import { addMonths, daysUntil, formatDateLong, monthKey, parseISODate, todayISO } from './date';
import { formatMoney, formatNumber } from './format';
import { DOC_INFO, energyWords, FUEL_UNIT, kindOf, priceKeyFor, vehicleTemplate } from './knowledge';
import type { AppData, DocReminder, FuelRecord, MaintenanceCategory, MaintenanceRecord, Vehicle } from './types';

export type ConsumptionSegment = {
  date: string;
  fromKm: number;
  toKm: number;
  liters: number;
  per100: number;
};

/**
 * Ardışık iki alım arasındaki km'de, sonraki alımda alınan miktar kadar yakıt harcandığı kabul edilir.
 * Tek tek dolumlar kısmi olabilir; ortalama tüm aralıkların toplamından hesaplandığı için dengelenir.
 */
export function consumptionSegments(fuel: FuelRecord[]): ConsumptionSegment[] {
  const sorted = [...fuel].sort((a, b) => a.km - b.km || a.date.localeCompare(b.date));
  const out: ConsumptionSegment[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const r = sorted[i];
    const dist = r.km - prev.km;
    if (dist <= 0) continue;
    const per100 = (r.liters / dist) * 100;
    // Hatalı girişleri (ör. yanlış km) analize katma
    if (per100 > 1 && per100 < 40) out.push({ date: r.date, fromKm: prev.km, toKm: r.km, liters: r.liters, per100 });
  }
  return out;
}

/**
 * Sağlam z-skoru ile aykırı (olağan dışı) tüketim aralıklarını bulur.
 * Yanlış km/litre girişi, yakıt kaçağı veya arıza bu şekilde yakalanır. En az 5 aralık gerekir.
 */
export function consumptionOutliers(segments: ConsumptionSegment[]): Set<ConsumptionSegment> {
  if (segments.length < 5) return new Set();
  const z = robustZScores(segments.map((x) => x.per100));
  return new Set(segments.filter((_, i) => Math.abs(z[i]) > OUTLIER_Z));
}

export function averageConsumption(segments: ConsumptionSegment[]): number | undefined {
  const liters = segments.reduce((s, x) => s + x.liters, 0);
  const km = segments.reduce((s, x) => s + (x.toKm - x.fromKm), 0);
  return km > 0 ? (liters / km) * 100 : undefined;
}

/** Tüm ekranlarda aynı sonuç çıksın diye: aralıklar, aykırı olanlar ve aykırılar çıkarılmış ortalama. */
export function consumptionStats(fuel: FuelRecord[]) {
  const segments = consumptionSegments(fuel);
  const outliers = consumptionOutliers(segments);
  return { segments, outliers, average: averageConsumption(segments.filter((x) => !outliers.has(x))) };
}

/** Km başı maliyet için gereken en az yol; daha kısası yanıltır. */
const MIN_COST_KM = 200;

/**
 * Km başı yakıt maliyeti: son 12 aydaki alımların km aralığına göre.
 * İlk alımın yakıtı aralıktan önceki yola aittir (Denklem 1'deki gibi); katılırsa maliyet şişer.
 */
export function fuelCostPerKm(fuel: FuelRecord[]): number | undefined {
  const yearAgo = addMonths(todayISO(), -12);
  const [first, ...rest] = fuel.filter((r) => r.date >= yearAgo).sort((a, b) => a.km - b.km || a.date.localeCompare(b.date));
  if (rest.length === 0) return undefined;
  const dist = rest[rest.length - 1].km - first.km;
  return dist > MIN_COST_KM ? rest.reduce((s, r) => s + r.total, 0) / dist : undefined;
}

/** Aracın yakıt ve bakım kayıtlarındaki en yüksek km. */
export function highestRecordKm(data: AppData, vehicleId: string): number {
  let km = 0;
  for (const r of data.fuel) if (r.vehicleId === vehicleId && r.km > km) km = r.km;
  for (const r of data.maintenance) if (r.vehicleId === vehicleId && r.km > km) km = r.km;
  return km;
}

/** Güncel km kayıtlardan türetilir; yanlış km'li kayıt silinince araç eski km'sine döner. */
export function currentKm(vehicle: Vehicle, data: AppData): number {
  return Math.max(vehicle.km, highestRecordKm(data, vehicle.id));
}

/** Aracın en son yakıt alımı veya şarjı. */
export function lastFuelRecord(data: AppData, vehicleId: string): FuelRecord | undefined {
  return data.fuel.filter((r) => r.vehicleId === vehicleId).sort((a, b) => b.date.localeCompare(a.date) || b.km - a.km)[0];
}

export type MonthBucket = { key: string; fuel: number; maintenance: number };

const monthTotal = (m: MonthBucket) => m.fuel + m.maintenance;

/** Aylık ortalama: bu ay bitmediği için tamamlanmış aylardan, onlar yoksa bu aydan hesaplanır. */
export function monthlyAverage(months: MonthBucket[]): number {
  const completed = months.slice(0, -1).filter((m) => monthTotal(m) > 0);
  const base = completed.length ? completed : months.filter((m) => monthTotal(m) > 0);
  return base.length ? base.reduce((s, m) => s + monthTotal(m), 0) / base.length : 0;
}

/**
 * Kullanım modeli kurulamadığında gelecek ay yakıt tahmini: tamamlanmış son 3 ayın ağırlıklı ortalaması.
 * Yarım kalan bu ay katılmaz; hiç tamamlanmış ay yoksa bu ayın hızı aya yayılır.
 */
export function trendForecast(months: MonthBucket[], today = todayISO()): number | undefined {
  const fuelMonths = months.slice(-4, -1).map((m) => m.fuel);
  const weights = [1, 2, 3];
  const wSum = fuelMonths.reduce((s, v, i) => (v > 0 ? s + weights[i] : s), 0);
  if (wSum > 0) return fuelMonths.reduce((s, v, i) => (v > 0 ? s + v * weights[i] : s), 0) / wSum;

  const spent = months[months.length - 1]?.fuel ?? 0;
  const date = parseISODate(today);
  const day = date.getDate();
  if (spent <= 0 || day < 7) return undefined;
  return (spent / day) * new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

export function monthlySpend(data: AppData, vehicleId: string, months = 6): MonthBucket[] {
  const today = todayISO();
  const keys: string[] = [];
  for (let i = months - 1; i >= 0; i--) keys.push(monthKey(addMonths(today.slice(0, 7) + '-01', -i)));
  const buckets = new Map(keys.map((k) => [k, { key: k, fuel: 0, maintenance: 0 }]));
  for (const r of data.fuel) {
    if (r.vehicleId !== vehicleId) continue;
    const b = buckets.get(monthKey(r.date));
    if (b) b.fuel += r.total;
  }
  for (const r of data.maintenance) {
    if (r.vehicleId !== vehicleId) continue;
    const b = buckets.get(monthKey(r.date));
    if (b) b.maintenance += r.cost;
  }
  return keys.map((k) => buckets.get(k)!);
}

export type DueItem = {
  category: MaintenanceCategory;
  title: string;
  lastRecord: MaintenanceRecord;
  kmLeft?: number;
  daysLeft?: number;
  /** Kullanım modeline göre hedef km'ye ulaşılacak tahmini tarih */
  predictedDate?: string;
  /** 'gecti' | 'yaklasti' | 'iyi' */
  status: 'gecti' | 'yaklasti' | 'iyi';
};

/** Her bakım türünün en son kaydına göre sıradaki bakımın durumunu hesaplar. */
export function maintenanceDue(data: AppData, vehicle: Vehicle, usage = usageModel(data, vehicle)): DueItem[] {
  const km = currentKm(vehicle, data);
  const latest = new Map<MaintenanceCategory, MaintenanceRecord>();
  for (const r of data.maintenance) {
    if (r.vehicleId !== vehicle.id) continue;
    const prev = latest.get(r.category);
    if (!prev || r.date > prev.date || (r.date === prev.date && r.km > prev.km)) latest.set(r.category, r);
  }
  const out: DueItem[] = [];
  for (const [category, r] of latest) {
    // En son kayıtta hedef yoksa o tür için hatırlatma yoktur (eski kaydın hedefi geçersizdir)
    if (!r.nextKm && !r.nextDate) continue;
    const kmLeft = r.nextKm !== undefined ? r.nextKm - km : undefined;
    const daysLeft = r.nextDate ? daysUntil(r.nextDate) : undefined;
    const predictedDate = usage && r.nextKm !== undefined && kmLeft! > 0 ? predictDateForKm(usage, r.nextKm) : undefined;
    const predictedDays = predictedDate ? daysUntil(predictedDate) : undefined;
    // Kısa aralıklı bakımlarda (motosiklette 2.000 km) uyarı aralığın son çeyreğinde başlar
    const warnKm = r.nextKm ? Math.min(1000, (r.nextKm - r.km) / 4) : 0;
    let status: DueItem['status'] = 'iyi';
    if ((kmLeft !== undefined && kmLeft <= 0) || (daysLeft !== undefined && daysLeft <= 0)) status = 'gecti';
    else if (
      (kmLeft !== undefined && kmLeft <= warnKm) ||
      (daysLeft !== undefined && daysLeft <= 30) ||
      (usage?.reliable && predictedDays !== undefined && predictedDays <= 14)
    )
      status = 'yaklasti';
    out.push({ category, title: vehicleTemplate(category, vehicle).label, lastRecord: r, kmLeft, daysLeft, predictedDate, status });
  }
  const rank = { gecti: 0, yaklasti: 1, iyi: 2 };
  const soon = (d: DueItem) => d.daysLeft ?? (d.predictedDate ? daysUntil(d.predictedDate) : 9999);
  return out.sort((a, b) => rank[a.status] - rank[b.status] || soon(a) - soon(b));
}

export function upcomingDocs(data: AppData, vehicleId?: string): DocReminder[] {
  return data.docs
    .filter((d) => !vehicleId || d.vehicleId === vehicleId)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
}

/** "1.200 km kaldı", "300 km geçti", "Bakım km’sine geldi" */
export function kmLeftText(kmLeft: number): string {
  if (kmLeft === 0) return 'Bakım km’sine geldi';
  return kmLeft > 0 ? `${formatNumber(kmLeft)} km kaldı` : `${formatNumber(-kmLeft)} km geçti`;
}

export function daysLeftText(daysLeft: number): string {
  if (daysLeft === 0) return 'Son gün bugün';
  return daysLeft > 0 ? `${daysLeft} gün kaldı` : `${-daysLeft} gün geçti`;
}

export type Insight = {
  level: 'iyi' | 'uyari' | 'bilgi' | 'kritik';
  icon: string;
  title: string;
  body: string;
};

/** Ana sayfanın alt başlığı: uyarılara göre aracın genel durumu. */
export function statusLine(insights: Insight[]): string {
  if (insights.some((i) => i.level === 'kritik')) return 'Acil ilgilenmen gereken işlemler var';
  if (insights.some((i) => i.level === 'uyari')) return 'Göz atman gereken uyarılar var';
  return 'Her şey kontrol altında';
}

export type AnalysisSummary = {
  avgPer100?: number;
  lastPer100?: number;
  totalFuel12m: number;
  totalMaintenance12m: number;
  costPerKm?: number;
  monthlyAvg: number;
  forecastNextMonth?: number;
  /** 'model': kullanım modeli × tüketim × güncel fiyat; 'trend': geçmiş ayların ağırlıklı ortalaması */
  forecastMethod?: 'model' | 'trend';
  usage?: UsageModel;
  /** Olağan dışı tüketim aralıkları */
  outliers: ConsumptionSegment[];
  segments: ConsumptionSegment[];
  months: MonthBucket[];
  insights: Insight[];
};

export function analyze(data: AppData, vehicle: Vehicle): AnalysisSummary {
  const fuel = data.fuel.filter((r) => r.vehicleId === vehicle.id);
  const maint = data.maintenance.filter((r) => r.vehicleId === vehicle.id);
  const unit = FUEL_UNIT[vehicle.fuelType];
  const electric = vehicle.fuelType === 'elektrik';
  const motorcycle = kindOf(vehicle) === 'motosiklet';
  const words = energyWords(vehicle.fuelType);
  // Aykırı değerler (ör. yanlış girilen km) ortalamayı bozmasın
  const { segments, outliers: outlierSet, average: avgPer100 } = consumptionStats(fuel);
  const lastSegment = segments.length ? segments[segments.length - 1] : undefined;
  const lastPer100 = lastSegment?.per100;
  const usage = usageModel(data, vehicle);

  const yearAgo = addMonths(todayISO(), -12);
  const fuel12 = fuel.filter((r) => r.date >= yearAgo);
  const maint12 = maint.filter((r) => r.date >= yearAgo);
  const totalFuel12m = fuel12.reduce((s, r) => s + r.total, 0);
  const totalMaintenance12m = maint12.reduce((s, r) => s + r.cost, 0);
  const costPerKm = fuelCostPerKm(fuel);

  const months = monthlySpend(data, vehicle.id, 6);
  const monthlyAvg = monthlyAverage(months);

  // Gelecek ay yakıt tahmini: tercihen kullanım modeli (günlük km) × ortalama tüketim × güncel birim fiyat
  const key = priceKeyFor(vehicle.fuelType);
  const unitPrice = (key ? data.settings.fuelPrices[key] : undefined) ?? lastFuelRecord(data, vehicle.id)?.pricePerLiter;
  let forecastNextMonth: number | undefined;
  let forecastMethod: AnalysisSummary['forecastMethod'];
  if (usage && avgPer100 && unitPrice) {
    forecastNextMonth = ((usage.kmPerDay * 30 * avgPer100) / 100) * unitPrice;
    forecastMethod = 'model';
  } else {
    forecastNextMonth = trendForecast(months);
    if (forecastNextMonth) forecastMethod = 'trend';
  }

  const insights: Insight[] = [];

  // 1) Tüketim anomalisi
  const recentOutlier = segments.slice(-3).reverse().find((x) => outlierSet.has(x));
  if (recentOutlier && avgPer100) {
    const high = recentOutlier.per100 > avgPer100;
    insights.push({
      level: 'uyari',
      icon: 'pulse',
      title: `Olağan dışı tüketim tespit edildi`,
      body: `${formatDateLong(recentOutlier.date)} ${electric ? 'şarjında' : 'alımında'} ${formatNumber(recentOutlier.per100, 1)} ${unit}/100 km çıktı; normalin ${formatNumber(avgPer100, 1)}. ${
        high
          ? electric
            ? 'Km veya miktar yanlış girilmiş olabilir; doğruysa batarya ya da şarj sorunu belirtisi olabilir.'
            : 'Km veya miktar yanlış girilmiş olabilir; doğruysa yakıt kaçağı ya da arıza belirtisi olabilir.'
          : 'Km veya miktar yanlış girilmiş olabilir; kaydı kontrol et.'
      } Bu değer ortalamaya katılmadı.`,
    });
  } else if (avgPer100 && lastPer100 && segments.length >= 3) {
    const diff = (lastPer100 - avgPer100) / avgPer100;
    if (diff > 0.15) {
      insights.push({
        level: 'uyari',
        icon: 'trending-up',
        title: `${electric ? 'Enerji' : 'Yakıt'} tüketimi %${Math.round(diff * 100)} arttı`,
        body: `${electric ? 'Son şarjda' : 'Son dolumda'} ${formatNumber(lastPer100, 1)} ${unit}/100 km tükettin; ortalaman ${formatNumber(avgPer100, 1)}. ${
          electric
            ? 'Lastik basıncını kontrol et; soğuk hava, klima/ısıtıcı ve yüksek hız tüketimi artırır.'
            : motorcycle
              ? 'Lastik basıncını, zincir gerginliğini, hava filtresini ve bujiyi kontrol et.'
              : 'Lastik basıncını, hava filtresini ve buji durumunu kontrol ettir. Yoğun şehir içi kullanım da artışa neden olur.'
        }`,
      });
    } else if (diff < -0.1) {
      insights.push({
        level: 'iyi',
        icon: 'trending-down',
        title: 'Tüketimin düştü, harika!',
        body: `${electric ? 'Son şarjda' : 'Son dolumda'} ortalamanın %${Math.round(-diff * 100)} altında tükettin (${formatNumber(lastPer100, 1)} ${unit}/100 km).`,
      });
    }
  } else if (fuel.length > 1 && segments.length === 0) {
    // Kayıt var ama km farkı yok ya da tüketim gerçekçi değil (aynı km, yanlış yazılmış km)
    insights.push({
      level: 'uyari',
      icon: 'alert-circle',
      title: 'Kayıtlardan tüketim hesaplanamadı',
      body: `${words.noun} kayıtlarındaki km’ler aynı ya da birbirinden çok uzak. Kayıtlara dokunup km’leri kontrol et; her alımda göstergedeki güncel km’yi yaz.`,
    });
  } else if (fuel.length === 1) {
    insights.push({
      level: 'bilgi',
      icon: 'information-circle',
      title: 'Tüketim hesabı için bir kayıt daha gerekli',
      body: electric
        ? 'Bir sonraki şarjını km bilgisiyle eklediğinde ortalama tüketimin hesaplanır.'
        : 'Bir sonraki yakıt alımını km bilgisiyle eklediğinde ortalama tüketimin hesaplanır.',
    });
  }

  // 2) Aylık harcama trendi
  const last = months[months.length - 1];
  const prevActive = months.slice(0, -1).filter((x) => x.fuel + x.maintenance > 0);
  if (prevActive.length >= 2) {
    const prevAvg = prevActive.reduce((s, x) => s + x.fuel + x.maintenance, 0) / prevActive.length;
    const lastTotal = last.fuel + last.maintenance;
    if (lastTotal > prevAvg * 1.3) {
      insights.push({
        level: 'uyari',
        icon: 'wallet',
        title: 'Bu ay harcaman ortalamanın üzerinde',
        body: `Bu ay ${formatMoney(lastTotal)} harcadın; önceki ayların ortalaması ${formatMoney(prevAvg)}.`,
      });
    }
  }

  // 3) Bakım/onarım payı
  const total12 = totalFuel12m + totalMaintenance12m;
  if (total12 > 0) {
    const repair = maint12.filter((r) => r.category === 'onarim').reduce((s, r) => s + r.cost, 0);
    if (repair / total12 > 0.3) {
      insights.push({
        level: 'uyari',
        icon: 'hammer',
        title: 'Arıza masrafların yüksek',
        body: `Son 12 ayda masraflarının %${Math.round((repair / total12) * 100)}'i plansız onarım. Düzenli periyodik bakım bu masrafları azaltır.`,
      });
    }
  }

  // 4) Bakımı geçen/yaklaşan kalemler
  for (const d of maintenanceDue(data, vehicle, usage)) {
    if (d.status === 'iyi') continue;
    const parts: string[] = [];
    if (d.kmLeft !== undefined) parts.push(kmLeftText(d.kmLeft));
    if (d.daysLeft !== undefined) parts.push(daysLeftText(d.daysLeft));
    if (d.predictedDate) parts.push(predictedText(d.predictedDate));
    insights.push({
      level: d.status === 'gecti' ? 'kritik' : 'uyari',
      icon: 'construct',
      title: `${d.title}: ${d.status === 'gecti' ? 'zamanı geçti' : 'zamanı yaklaşıyor'}`,
      body: `${parts.join(' · ')}. ${vehicleTemplate(d.category, vehicle).tip}`,
    });
  }

  // 5) Belgeler
  for (const doc of data.docs.filter((x) => x.vehicleId === vehicle.id)) {
    const n = daysUntil(doc.expiryDate);
    if (n < 0) {
      insights.push({
        level: 'kritik',
        icon: 'alert-circle',
        title: DOC_INFO[doc.type].expiredTitle,
        body: DOC_INFO[doc.type].expiredAdvice,
      });
    } else if (n <= 15) {
      insights.push({
        level: 'uyari',
        icon: 'calendar',
        title: `${DOC_INFO[doc.type].label}: ${n === 0 ? 'son gün bugün' : `${n} gün kaldı`}`,
        body:
          doc.type === 'kasko' || doc.type === 'trafik'
            ? 'Yenilemeden önce en az 3 şirketten teklif alırsan ciddi tasarruf edebilirsin.'
            : 'Son güne bırakmamak için şimdiden planla.',
      });
    }
  }

  // 6) Tahmin ve kişisel tasarruf önerisi
  if (forecastNextMonth && forecastNextMonth > 0) {
    const saving = forecastNextMonth * 0.1;
    insights.push({
      level: 'bilgi',
      icon: 'bulb',
      title: `Gelecek ay ${words.lower} tahmini: ${formatMoney(forecastNextMonth)}`,
      body:
        forecastMethod === 'model' && usage
          ? `Günde ortalama ${formatNumber(usage.kmPerDay, 0)} km gittiğin öğrenildi; ayda yaklaşık ${formatNumber(usage.kmPerDay * 30, 0)} km. Sabit hızda sürüş ve doğru lastik basıncıyla tüketimi %10 azaltırsan ayda ≈ ${formatMoney(saving)} tasarruf edersin.`
          : `Son ayların harcamasına göre hesaplandı. ${electric ? 'Yumuşak hızlanma ve rejeneratif frenleme' : 'Ani hızlanma ve rölantide beklemeyi azaltmak'} ayda ≈ ${formatMoney(saving)} tasarruf sağlayabilir.`,
    });
  }

  // 7) Sigorta yenilemede geçen yılki tutar
  for (const doc of data.docs.filter((x) => x.vehicleId === vehicle.id && x.cost && (x.type === 'trafik' || x.type === 'kasko'))) {
    const n = daysUntil(doc.expiryDate);
    if (n >= 0 && n <= 45) {
      insights.push({
        level: 'bilgi',
        icon: 'pricetag',
        title: `${DOC_INFO[doc.type].label} yenileme bütçesi`,
        body: `Mevcut poliçen ${formatMoney(doc.cost!)}. Yenilemeden önce en az 3 teklif alıp bu tutarla karşılaştır.`,
      });
    }
  }

  if (insights.length === 0) {
    insights.push({
      level: 'iyi',
      icon: 'checkmark-circle',
      title: 'Her şey yolunda görünüyor',
      body: fuel.length + maint.length === 0
        ? `${words.noun} ve bakım kayıtları ekledikçe burada sana özel analizler göreceksin.`
        : 'Yaklaşan bir işlem veya olağan dışı bir masraf yok.',
    });
  }

  const order = { kritik: 0, uyari: 1, bilgi: 2, iyi: 3 };
  insights.sort((a, b) => order[a.level] - order[b.level]);

  return {
    avgPer100,
    lastPer100,
    totalFuel12m,
    totalMaintenance12m,
    costPerKm,
    monthlyAvg,
    forecastNextMonth,
    forecastMethod,
    usage,
    outliers: segments.filter((x) => outlierSet.has(x)),
    segments,
    months,
    insights,
  };
}
