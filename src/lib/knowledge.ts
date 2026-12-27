// Türkiye'deki araç sahipliği kuralları ve genel bakım bilgileri.
// Değerler genel kabul gören ortalamalardır; aracın kullanım kılavuzu her zaman önceliklidir.

import { addMonths, addYears, parseISODate, toISODate } from './date';
import type { DocType, FuelType, MaintenanceCategory, Vehicle, VehicleKind } from './types';

/** Kurallar ve bakım önerileri aracın türüne ve yakıtına göre değişir. */
export type VehicleProfile = Pick<Vehicle, 'kind' | 'fuelType'>;

export type DocInfo = {
  label: string;
  short: string;
  icon: 'shield-checkmark' | 'shield' | 'clipboard' | 'cash';
  color: string;
  mandatory: boolean;
  description: string;
  /** Başlangıç tarihinden bitiş tarihini hesaplar */
  validity: string;
  /** Son gün geçtiğinde gösterilen kısa etiket, başlık ve öneri */
  expiredBadge: string;
  expiredTitle: string;
  expiredAdvice: string;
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
    expiredBadge: 'Süresi doldu',
    expiredTitle: 'Trafik Sigortası süresi doldu',
    expiredAdvice: 'Bu zorunlu bir sigorta; ceza ve trafikten men riskine karşı hemen yenile.',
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
    expiredBadge: 'Süresi doldu',
    expiredTitle: 'Kasko süresi doldu',
    expiredAdvice: 'Kaskon şu an geçersiz; olası hasarlar karşılanmaz.',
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
    expiredBadge: 'Süresi doldu',
    expiredTitle: 'Araç Muayenesi süresi doldu',
    expiredAdvice: 'Gecikme ücreti ve trafikten men riskine karşı hemen randevu al.',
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
    expiredBadge: 'Gecikti',
    expiredTitle: 'MTV taksitinin son günü geçti',
    expiredAdvice: 'Ödemediysen gecikme zammı işler. Ödediysen bu taksiti hatırlatıcıdan kaldır.',
  },
};

export const DOC_ORDER: DocType[] = ['trafik', 'muayene', 'kasko', 'mtv'];

/** Belgenin açıklaması; motosiklette MTV kuralı farklıdır. */
export function docDescription(type: DocType, kind: VehicleKind): string {
  if (type === 'mtv' && kind === 'motosiklet') {
    return 'Tutar silindir hacmine ve yaşa göre değişir; Ocak ve Temmuz sonuna kadar iki taksitte ödenir. 100 cc ve altı motosikletler muaf sayılır, güncel durumu GİB’den kontrol et.';
  }
  return DOC_INFO[type].description;
}

/** Bildirim başlığı: bitişe kalan güne göre. */
export function reminderTitle(type: DocType, days: number): string {
  if (type === 'mtv') {
    if (days === 0) return 'MTV son ödeme günü bugün!';
    if (days === 1) return 'MTV son ödeme günü yarın!';
    return `MTV son ödeme gününe ${days} gün kaldı`;
  }
  const { label } = DOC_INFO[type];
  if (days === 0) return `${label} bugün sona eriyor!`;
  if (days === 1) return `${label} yarın sona eriyor!`;
  return `${label} bitişine ${days} gün kaldı`;
}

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

/** Aracın model yılına göre ilk muayene tarihi tahmini (otomobil ve motosiklette ilk muayene 3. yılda). */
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
const MOTO_INTERVALS: Partial<Record<MaintenanceCategory, Partial<MaintenanceTemplate>>> = {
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

/** Elektrikli araçta farklı olan bakımlar (yağ ve triger zaten listelenmez). */
const ELECTRIC_OVERRIDES: Partial<Record<MaintenanceCategory, Partial<MaintenanceTemplate>>> = {
  filtre: {
    label: 'Polen filtresi',
    intervalKm: undefined,
    tip: 'Elektrikli araçta hava ve yakıt filtresi yoktur; polen filtresi genelde yılda bir değişir.',
  },
  fren: { tip: 'Rejeneratif frenleme sayesinde balatalar daha uzun dayanır; hidroliği ve disk paslanmasını kontrol ettir.' },
  lastik: { tip: 'Elektrikli araçlar ağır olduğundan lastikler daha hızlı aşınabilir; rotasyon ve diş derinliğini takip et.' },
  aku: { label: '12V akü', tip: 'Elektrikli araçta da yardımcı 12V akü bulunur; çekiş bataryasından ayrıdır.' },
  periyodik: { tip: 'Fren hidroliği, soğutma sıvısı, lastikler ve yazılım güncellemeleri kontrol edilir.' },
};
const ELECTRIC_MOTO_OVERRIDES: Partial<Record<MaintenanceCategory, Partial<MaintenanceTemplate>>> = {
  zincir: { label: 'Zincir / kayış', tip: 'Elektrikli motosiklette aktarma zinciri veya kayışının gerginliğini ve aşınmasını kontrol ettir.' },
  periyodik: { tip: 'Fren, zincir veya kayış, far, batarya bağlantıları ve yazılımın genel kontrolü.' },
};

export const KIND_LABEL: Record<VehicleKind, string> = { otomobil: 'Otomobil', motosiklet: 'Motosiklet' };

export function kindOf(v: Partial<VehicleProfile> | undefined): VehicleKind {
  return v?.kind === 'motosiklet' ? 'motosiklet' : 'otomobil';
}

/** Araç listelerinde gösterilecek simge. */
/** "elektrikli", "motosiklet"… Belirtinin neden bu araca uymadığını anlatırken kullanılır. */
export function fuelNoun(v: Partial<VehicleProfile>): string {
  const moto = kindOf(v) === 'motosiklet';
  return v.fuelType === 'elektrik' ? (moto ? 'elektrikli motosiklet' : 'elektrikli araç') : moto ? 'motosiklet' : 'otomobil';
}

export function vehicleIcon(v: Partial<VehicleProfile> | undefined): string {
  if (kindOf(v) !== 'motosiklet') return 'car-sport';
  return v?.fuelType === 'elektrik' ? 'mc:motorbike-electric' : 'mc:motorbike';
}

/** Araç türü ve yakıta göre şablon. Motosiklette kısa aralıklar, elektrikli araçta kendine özgü öneriler uygulanır. */
export function templateForVehicle(category: MaintenanceCategory, kind: VehicleKind = 'otomobil', fuel?: FuelType): MaintenanceTemplate {
  const t = templateFor(category);
  const electric = fuel === 'elektrik';
  if (kind !== 'motosiklet') return electric ? { ...t, ...ELECTRIC_OVERRIDES[category] } : t;
  return { ...t, ...MOTO_INTERVALS[category], ...(electric ? ELECTRIC_MOTO_OVERRIDES[category] : undefined) };
}

/** Kayıtlı bir aracın şablonu; araç yoksa genel (otomobil) şablon. */
export function vehicleTemplate(category: MaintenanceCategory, vehicle: Partial<VehicleProfile> | undefined): MaintenanceTemplate {
  return templateForVehicle(category, kindOf(vehicle), vehicle?.fuelType);
}

/**
 * Araca uygun bakım türleri: elektrikli araçta motor yağı ve triger yoktur, motosiklette triger yerine
 * zincir/varyatör bakımı vardır, otomobilde zincir bakımı yoktur. Elektrikli motosiklette filtre de yoktur.
 */
export function templatesFor(fuel: FuelType, kind: VehicleKind = 'otomobil'): MaintenanceTemplate[] {
  const electric = fuel === 'elektrik';
  const motorcycle = kind === 'motosiklet';
  return MAINTENANCE_TEMPLATES.filter((t) => {
    if (electric && (t.category === 'yag' || t.category === 'triger')) return false;
    if (electric && motorcycle && t.category === 'filtre') return false;
    if (motorcycle && t.category === 'triger') return false;
    if (!motorcycle && t.category === 'zincir') return false;
    return true;
  }).map((t) => templateForVehicle(t.category, kind, fuel));
}

/** Şablona göre sonraki bakım hedefini önerir. */
export function suggestNextService(category: MaintenanceCategory, dateISO: string, km: number, kind: VehicleKind = 'otomobil', fuel?: FuelType) {
  const t = templateForVehicle(category, kind, fuel);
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

/** Yakıt ekranlarının metinleri: elektrikli araçta "yakıt" yerine "şarj" kullanılır. */
export function energyWords(fuel: FuelType) {
  return fuel === 'elektrik'
    ? { noun: 'Şarj', lower: 'şarj', add: 'Şarj ekle', screen: 'Şarj Takibi', list: 'Şarj kayıtları', icon: 'flash' }
    : { noun: 'Yakıt', lower: 'yakıt', add: 'Yakıt ekle', screen: 'Yakıt Takibi', list: 'Yakıt alımları', icon: 'water' };
}

/** Mevsime göre gündem önerileri. */
export function seasonalTips(now = new Date(), vehicle?: Partial<VehicleProfile>): { title: string; body: string; icon: string }[] {
  const m = now.getMonth(); // 0 = Ocak
  const motorcycle = kindOf(vehicle) === 'motosiklet';
  const electric = vehicle?.fuelType === 'elektrik';
  const tips: { title: string; body: string; icon: string }[] = [];
  if (m >= 9 && m <= 11) {
    tips.push({
      icon: 'snow',
      title: 'Kış hazırlığı',
      body: motorcycle
        ? 'Akü şarjını, zincir yağlamasını ve lastik diş derinliğini kontrol et; soğuk ve ıslak yolda lastikler geç ısınır.'
        : electric
          ? 'Kış lastiği ve silecek kontrolü zamanı. Soğukta menzil düşer; yola çıkmadan aracı şarjdayken ısıtmak menzili korur.'
          : 'Kış lastiği, antifriz, akü ve silecek kontrolü için en uygun dönem.',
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
    tips.push(
      motorcycle
        ? {
            icon: 'sunny',
            title: 'Sezon açılışı',
            body: 'Motorun kışın az kullanıldıysa akü, lastik basıncı, zincir gerginliği ve fren hidroliğini kontrol et.',
          }
        : {
            icon: 'sunny',
            title: 'Yaz lastiğine geçiş',
            body: 'Hava sıcaklığı sürekli 7°C üzerine çıktığında yaz lastiğine geçmek tüketimi azaltır.',
          },
    );
  }
  if (m === 4 || m === 5) {
    tips.push(
      motorcycle
        ? {
            icon: 'shield-checkmark',
            title: 'Ekipman kontrolü',
            body: 'Kask vizörünü, eldiveni ve koruyucu montunu yaz sezonu öncesi gözden geçir.',
          }
        : {
            icon: 'thermometer',
            title: 'Klima bakımı',
            body: 'Yaz öncesi klima gazı ve polen filtresi kontrolü yaptırmanın tam zamanı.',
          },
    );
  }
  if (m === 7 || m === 8) {
    tips.push({
      icon: 'speedometer',
      title: 'Uzun yol kontrolü',
      body: motorcycle
        ? 'Tatil dönüşü lastik basıncı, zincir ve fren kontrolü yapmayı unutma.'
        : electric
          ? 'Tatil dönüşü lastik basıncı ve fren kontrolü yap; uzun yolda şarj noktalarını önceden planla.'
          : 'Tatil dönüşü lastik basıncı, yağ seviyesi ve fren kontrolü yapmayı unutma.',
    });
  }
  tips.push({
    icon: 'speedometer',
    title: 'Tasarruf ipucu',
    body: 'Doğru lastik basıncı ve sabit hızda sürüş tüketimi %5–10 azaltabilir.',
  });
  return tips;
}
