// Türkiye'deki araç sahipliği kuralları ve genel bakım bilgileri.
// Değerler genel kabul gören ortalamalardır; aracın kullanım kılavuzu her zaman önceliklidir.

import { addMonths, addYears, parseISODate, toISODate } from './date';
import type { DocType, FuelType, MaintenanceCategory, Vehicle, VehicleKind } from './types';

export type DocInfo = {
  label: string;
  short: string;
  icon: 'shield-checkmark' | 'shield' | 'clipboard' | 'cash';
  color: string;
  mandatory: boolean;
  description: string;
  /** Başlangıç tarihinden bitiş tarihini hesaplar */
  validity: string;
};

export const DOC_INFO: Record<DocType, DocInfo> = {
  trafik: {
    label: 'Trafik Sigortası',
    short: 'Trafik Sig.',
    icon: 'shield-checkmark',
    color: '#16A34A',
    mandatory: true,
    description:
      'Zorunlu Mali Sorumluluk Sigortası. Süresi geçen araç trafikten men edilebilir ve para cezası uygulanır.',
    validity: '1 yıl',
  },
  kasko: {
    label: 'Kasko',
    short: 'Kasko',
    icon: 'shield',
    color: '#2563EB',
    mandatory: false,
    description:
      'İsteğe bağlıdır; kendi aracındaki hasarı karşılar. Yenilemeden önce birkaç şirketten teklif almak tasarruf sağlar.',
    validity: '1 yıl',
  },
  muayene: {
    label: 'Araç Muayenesi',
    short: 'Muayene',
    icon: 'clipboard',
    color: '#EA580C',
    mandatory: true,
    description:
      'TÜVTÜRK muayenesi. Otomobil ve motosikletlerde ilk muayene trafiğe çıkıştan 3 yıl sonra, sonrasında 2 yılda bir yapılır. Geciken muayenede gecikme ücreti ödenir.',
    validity: '2 yıl',
  },
  mtv: {
    label: 'Motorlu Taşıtlar Vergisi',
    short: 'MTV',
    icon: 'cash',
    color: '#9333EA',
    mandatory: true,
    description:
      'Yılda iki taksit: Ocak ve Temmuz ayı sonuna kadar ödenir. Geciken ödemeye gecikme zammı eklenir.',
    validity: '6 ay (taksit)',
  },
};

export const DOC_ORDER: DocType[] = ['trafik', 'muayene', 'kasko', 'mtv'];

/** Belgenin başlangıç/son yapılma tarihinden bir sonraki bitiş tarihini önerir. */
export function suggestExpiry(type: DocType, fromISO: string): string {
  switch (type) {
    case 'trafik':
    case 'kasko':
      return addYears(fromISO, 1);
    case 'muayene':
      return addYears(fromISO, 2);
    case 'mtv':
      return nextMtvDeadline(fromISO);
  }
}

/** Verilen tarihten sonraki ilk MTV son ödeme günü (31 Ocak veya 31 Temmuz). */
export function nextMtvDeadline(fromISO: string): string {
  const d = parseISODate(fromISO);
  const y = d.getFullYear();
  const jan = new Date(y, 0, 31);
  const jul = new Date(y, 6, 31);
  if (d <= jan) return toISODate(jan);
  if (d <= jul) return toISODate(jul);
  return toISODate(new Date(y + 1, 0, 31));
}

/** Aracın model yılına göre ilk muayene tarihi tahmini (otomobil). */
export function firstInspectionGuess(modelYear: number): string {
  return addYears(`${modelYear}-06-01`, 3);
}

export type MaintenanceTemplate = {
  category: MaintenanceCategory;
  label: string;
  icon: string;
  /** Önerilen tekrar aralığı (km); yoksa km'ye bağlı değil */
  intervalKm?: number;
  /** Önerilen tekrar aralığı (ay) */
  intervalMonths?: number;
  tip: string;
};

export const MAINTENANCE_TEMPLATES: MaintenanceTemplate[] = [
  {
    category: 'yag',
    label: 'Yağ değişimi',
    icon: 'mc:oil',
    intervalKm: 10000,
    intervalMonths: 12,
    tip: 'Motor yağı ve yağ filtresi genelde 10.000–15.000 km veya yılda bir değişir.',
  },
  {
    category: 'filtre',
    label: 'Filtre değişimi',
    icon: 'mc:air-filter',
    intervalKm: 15000,
    intervalMonths: 12,
    tip: 'Hava, polen ve yakıt filtreleri; tozlu yollarda daha sık değiştirilmelidir.',
  },
  {
    category: 'fren',
    label: 'Fren balata/disk',
    icon: 'mc:car-brake-alert',
    intervalKm: 30000,
    tip: 'Balatalar ortalama 30.000–40.000 km dayanır; ses veya titreme varsa erken kontrol ettir.',
  },
  {
    category: 'lastik',
    label: 'Lastik',
    icon: 'mc:tire',
    intervalMonths: 6,
    tip: 'Kış lastiğine Kasım sonunda, yaz lastiğine Nisan başında geçilir. Diş derinliği en az 1,6 mm olmalı.',
  },
  {
    category: 'aku',
    label: 'Akü',
    icon: 'mc:car-battery',
    intervalMonths: 48,
    tip: 'Akü ömrü ortalama 3–5 yıldır; soğuk havada zor çalışma ilk belirtidir.',
  },
  {
    category: 'triger',
    label: 'Triger seti',
    icon: 'mc:engine-outline',
    intervalKm: 90000,
    intervalMonths: 60,
    tip: 'Triger kayışı koparsa motor ağır hasar görebilir; değişim aralığını kılavuzdan teyit et.',
  },
  {
    category: 'zincir',
    label: 'Zincir / varyatör',
    icon: 'mc:link-variant',
    intervalKm: 20000,
    tip: "Motosiklette zincir her 500–1.000 km'de yağlanmalı; zincir-dişli seti veya scooter varyatör kayışı ortalama 20.000 km'de değişir.",
  },
  {
    category: 'periyodik',
    label: 'Periyodik bakım',
    icon: 'construct',
    intervalKm: 15000,
    intervalMonths: 12,
    tip: 'Yetkili/özel serviste yapılan genel kontrol ve sarf malzemesi değişimi.',
  },
  {
    category: 'onarim',
    label: 'Arıza / Onarım',
    icon: 'hammer',
    tip: 'Plansız arıza ve tamirler. Kayıt tutmak, tekrar eden sorunları görmeni sağlar.',
  },
  {
    category: 'diger',
    label: 'Diğer',
    icon: 'ellipsis-horizontal',
    tip: 'Yıkama, kaporta, cam, aksesuar gibi diğer giderler.',
  },
];

export function templateFor(category: MaintenanceCategory): MaintenanceTemplate {
  return MAINTENANCE_TEMPLATES.find((t) => t.category === category) ?? MAINTENANCE_TEMPLATES[MAINTENANCE_TEMPLATES.length - 1];
}

/** Motosiklette aralıklar daha kısadır (Ara rapor Tablo 2). Yalnızca farklı olan değerler yazılır. */
const MOTO_INTERVALS: Partial<Record<MaintenanceCategory, { intervalKm?: number; intervalMonths?: number; tip?: string }>> = {
  yag: {
    intervalKm: 2000,
    intervalMonths: 6,
    tip: 'Motosiklette ilk yağ değişimi 1.000 km’de (rodaj), sonrası 2.000 km veya 6 ayda bir yapılmalı; scooterlarda şanzıman (dişli) yağını da kontrol ettir.',
  },
  filtre: { intervalKm: 12000, intervalMonths: 12, tip: 'Hava filtresi ortalama 12.000 km’de değişir; tozlu yollarda daha sık temizlenmelidir.' },
  fren: { intervalKm: 15000, tip: 'Motosiklet balataları ortalama 10.000–20.000 km dayanır; fren hidroliği 2 yılda bir yenilenmelidir.' },
  lastik: { tip: 'Lastik basıncını iki haftada bir kontrol et; motosiklette düşük basınç yol tutuşunu ciddi şekilde azaltır.' },
  periyodik: { intervalKm: 6000, intervalMonths: 12, tip: 'Motosiklette genel bakım genelde 6.000 km veya yılda bir yapılır.' },
};

export const KIND_LABEL: Record<VehicleKind, string> = { otomobil: 'Otomobil', motosiklet: 'Motosiklet' };

export function kindOf(v: Pick<Vehicle, 'kind'> | undefined): VehicleKind {
  return v?.kind === 'motosiklet' ? 'motosiklet' : 'otomobil';
}

/** Araç listelerinde gösterilecek simge. */
export function vehicleIcon(v: Pick<Vehicle, 'kind'> | undefined): string {
  return kindOf(v) === 'motosiklet' ? 'mc:motorbike' : 'car-sport';
}

/** Araç türü ve yakıta göre şablon. Motosiklette kısa aralıklar uygulanır. */
export function templateForVehicle(category: MaintenanceCategory, kind: VehicleKind = 'otomobil'): MaintenanceTemplate {
  const t = templateFor(category);
  if (kind !== 'motosiklet') return t;
  const moto = MOTO_INTERVALS[category];
  if (!moto) return t;
  const { tip, ...interval } = moto;
  return { ...t, ...(moto.intervalKm || moto.intervalMonths ? { intervalKm: interval.intervalKm, intervalMonths: interval.intervalMonths } : {}), tip: tip ?? t.tip };
}

/**
 * Araca uygun bakım türleri: elektrikli araçta motor yağı ve triger yoktur, motosiklette triger yerine
 * zincir/varyatör bakımı vardır, otomobilde zincir bakımı yoktur.
 */
export function templatesFor(fuel: FuelType, kind: VehicleKind = 'otomobil'): MaintenanceTemplate[] {
  return MAINTENANCE_TEMPLATES.filter((t) => {
    if (fuel === 'elektrik' && (t.category === 'yag' || t.category === 'triger')) return false;
    if (kind === 'motosiklet' && t.category === 'triger') return false;
    if (kind !== 'motosiklet' && t.category === 'zincir') return false;
    return true;
  }).map((t) => templateForVehicle(t.category, kind));
}

/** Şablona göre sonraki bakım hedefini önerir. */
export function suggestNextService(category: MaintenanceCategory, dateISO: string, km: number, kind: VehicleKind = 'otomobil') {
  const t = templateForVehicle(category, kind);
  return {
    nextKm: t.intervalKm ? km + t.intervalKm : undefined,
    nextDate: t.intervalMonths ? addMonths(dateISO, t.intervalMonths) : undefined,
  };
}

export const FUEL_LABEL: Record<FuelType, string> = {
  benzin: 'Benzin',
  dizel: 'Dizel',
  lpg: 'LPG',
  hibrit: 'Hibrit',
  elektrik: 'Elektrik',
};

/** Yakıt tipinin pompadaki fiyat anahtarı (hibrit benzin alır). */
export function priceKeyFor(fuel: FuelType): 'benzin' | 'dizel' | 'lpg' | undefined {
  if (fuel === 'benzin' || fuel === 'hibrit') return 'benzin';
  if (fuel === 'dizel') return 'dizel';
  if (fuel === 'lpg') return 'lpg';
  return undefined;
}

export const FUEL_UNIT: Record<FuelType, string> = {
  benzin: 'L',
  dizel: 'L',
  lpg: 'L',
  hibrit: 'L',
  elektrik: 'kWh',
};

/** Mevsime göre gündem önerileri. */
export function seasonalTips(now = new Date()): { title: string; body: string; icon: string }[] {
  const m = now.getMonth(); // 0 = Ocak
  const tips: { title: string; body: string; icon: string }[] = [];
  if (m >= 9 && m <= 11) {
    tips.push({
      icon: 'snow',
      title: 'Kış hazırlığı',
      body: 'Kış lastiği, antifriz, akü ve silecek kontrolü için en uygun dönem.',
    });
  }
  if (m === 0 || m === 6) {
    tips.push({
      icon: 'cash',
      title: 'MTV ödeme ayı',
      body: 'Motorlu Taşıtlar Vergisi taksitinin son günü bu ayın sonu. Gecikme zammına dikkat.',
    });
  }
  if (m === 2 || m === 3) {
    tips.push({
      icon: 'sunny',
      title: 'Yaz lastiğine geçiş',
      body: 'Hava sıcaklığı sürekli 7°C üzerine çıktığında yaz lastiğine geçmek yakıt tasarrufu sağlar.',
    });
  }
  if (m === 4 || m === 5) {
    tips.push({
      icon: 'thermometer',
      title: 'Klima bakımı',
      body: 'Yaz öncesi klima gazı ve polen filtresi kontrolü yaptırmanın tam zamanı.',
    });
  }
  if (m === 7 || m === 8) {
    tips.push({
      icon: 'car',
      title: 'Uzun yol kontrolü',
      body: 'Tatil dönüşü lastik basıncı, yağ seviyesi ve fren kontrolü yapmayı unutma.',
    });
  }
  tips.push({
    icon: 'speedometer',
    title: 'Tasarruf ipucu',
    body: 'Doğru lastik basıncı ve sabit hızda sürüş yakıt tüketimini %5–10 azaltabilir.',
  });
  return tips;
}
