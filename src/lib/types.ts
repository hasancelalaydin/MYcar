export type FuelType = 'benzin' | 'dizel' | 'lpg' | 'hibrit' | 'elektrik';

/** Araç türü. Eski kayıtlarda alan yoksa otomobil kabul edilir. */
export type VehicleKind = 'otomobil' | 'motosiklet';

export type Vehicle = {
  id: string;
  /** Yoksa 'otomobil' */
  kind?: VehicleKind;
  brand: string;
  model: string;
  bodyType: string;
  year: number;
  plate: string;
  km: number;
  fuelType: FuelType;
  /** Araçlarım ve ana sayfada gösterilen profil fotoğrafı */
  photoUri?: string;
  createdAt: string;
};

export type DocType = 'trafik' | 'kasko' | 'muayene' | 'mtv';

export type DocReminder = {
  id: string;
  vehicleId: string;
  type: DocType;
  /** ISO tarih (YYYY-MM-DD) — belgenin son geçerlilik günü */
  expiryDate: string;
  company?: string;
  /** Sigorta poliçe tutarı (yalnızca trafik/kasko) */
  cost?: number;
  note?: string;
};

export type MaintenanceCategory =
  | 'yag'
  | 'filtre'
  | 'fren'
  | 'lastik'
  | 'aku'
  | 'triger'
  | 'zincir'
  | 'periyodik'
  | 'onarim'
  | 'diger';

export type MaintenanceRecord = {
  id: string;
  vehicleId: string;
  date: string;
  km: number;
  category: MaintenanceCategory;
  title: string;
  cost: number;
  workshop?: string;
  note?: string;
  /** Bir sonraki bakım için hedef km (opsiyonel) */
  nextKm?: number;
  /** Bir sonraki bakım için hedef tarih (opsiyonel) */
  nextDate?: string;
};

export type FuelRecord = {
  id: string;
  vehicleId: string;
  date: string;
  km: number;
  liters: number;
  pricePerLiter: number;
  total: number;
  /** Formda artık sorulmaz; eski kayıtlarda korunur. */
  fullTank?: boolean;
  station?: string;
  receiptUri?: string;
};

export type ParkingSpot = {
  vehicleId: string;
  latitude: number;
  longitude: number;
  savedAt: string;
  address?: string;
  note?: string;
  photoUri?: string;
};

export type FuelPrices = {
  benzin?: number;
  dizel?: number;
  lpg?: number;
  updatedAt?: string;
  source?: 'manuel' | 'yakit-kaydi' | 'api';
  /** LPG fiyatının alındığı son yakıt kaydının tarihi */
  lpgDate?: string;
  /** LPG fiyatı ayarlardan elle girildiyse true (alımdan geldiyse yok) */
  lpgManual?: boolean;
};

export type Settings = {
  userName: string;
  activeVehicleId?: string;
  /** Bitiş tarihinden kaç gün önce hatırlatılacağı */
  notifyDaysBefore: number[];
  /** Canlı yakıt fiyatı için Opet il kodu */
  fuelProvince: number;
  fuelPrices: FuelPrices;
};

export type AppData = {
  version: 1;
  vehicles: Vehicle[];
  docs: DocReminder[];
  maintenance: MaintenanceRecord[];
  fuel: FuelRecord[];
  parking: ParkingSpot[];
  settings: Settings;
};
