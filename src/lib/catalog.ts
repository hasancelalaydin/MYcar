// Türkiye pazarında yaygın otomobil ve motosiklet marka/modelleri. Listede olmayan araçlar elle girilebilir.

import { isElectricMoto, MOTO_CATALOG } from './motoCatalog';
import type { FuelType, VehicleKind } from './types';

export type CatalogModel = { name: string; body: string };
export type CatalogBrand = { brand: string; models: CatalogModel[] };

const m = (name: string, body: string): CatalogModel => ({ name, body });
const list = (body: string, names: string[]) => names.map((n) => m(n, body));

const HB = 'Hatchback';
const SD = 'Sedan';
const SUV = 'SUV';
const SW = 'Station Wagon';
const HT = 'Hafif Ticari';
const CO = 'Crossover';

export const CATALOG: CatalogBrand[] = [
  { brand: 'Alfa Romeo', models: [m('Giulietta', HB), m('Giulia', SD), m('Tonale', SUV), m('Junior', SUV)] },
  { brand: 'Audi', models: [m('A1', HB), m('A3', SD), m('A3 Sportback', HB), m('A4', SD), m('A5', 'Coupe'), m('A6', SD), ...list(SUV, ['Q2', 'Q3', 'Q5', 'Q7', 'Q4 e-tron', 'Q8 e-tron'])] },
  { brand: 'BMW', models: [m('1 Serisi', HB), m('2 Serisi Gran Coupe', SD), m('3 Serisi', SD), m('4 Serisi', 'Coupe'), m('5 Serisi', SD), ...list(SUV, ['X1', 'X2', 'X3', 'X5', 'iX1', 'iX']), m('i4', SD)] },
  { brand: 'BYD', models: [m('Atto 3', SUV), m('Seal', SD), m('Dolphin', HB), m('Seal U', SUV), m('Seal U DM-i', SUV), m('Sealion 7', SUV), m('Atto 2', SUV)] },
  { brand: 'Chery', models: [...list(SUV, ['Tiggo 4 Pro', 'Tiggo 7 Pro', 'Tiggo 8 Pro', 'Omoda 5', 'Tiggo 7 Pro PHEV'])] },
  { brand: 'Chevrolet', models: [m('Aveo', SD), m('Cruze', SD), m('Spark', HB), m('Captiva', SUV), m('Lacetti', SD)] },
  { brand: 'Citroën', models: [m('C3', HB), m('C4', HB), m('C4 X', SD), m('C-Elysée', SD), m('C3 Aircross', SUV), m('C5 Aircross', SUV), m('Berlingo', HT), m('Nemo', HT)] },
  { brand: 'Cupra', models: [m('Formentor', SUV), m('Leon', HB), m('Born', HB), m('Terramar', SUV)] },
  { brand: 'Dacia', models: [m('Sandero', HB), m('Sandero Stepway', HB), m('Duster', SUV), m('Jogger', 'MPV'), m('Logan', SD), m('Spring', HB), m('Bigster', SUV)] },
  { brand: 'DS', models: [m('DS 3 Crossback', SUV), m('DS 4', HB), m('DS 7', SUV)] },
  {
    brand: 'Fiat',
    models: [
      m('Egea', SD), m('Egea Cross', CO), m('Egea Hatchback', HB), m('Egea SW', SW), m('Linea', SD), m('Punto', HB), m('Palio', HB),
      m('Albea', SD), m('Tipo', HB), m('Doblo', HT), m('Fiorino', HT), m('500', HB), m('500X', SUV), m('Panda', HB), m('600', SUV), m('Topolino', HB),
    ],
  },
  {
    brand: 'Ford',
    models: [
      m('Fiesta', HB), m('Focus', SD), m('Focus Hatchback', HB), m('Mondeo', SD), m('Puma', SUV), m('Kuga', SUV), m('EcoSport', SUV),
      m('Mustang Mach-E', SUV), m('Explorer EV', SUV), m('Courier', HT), m('Connect', HT), m('Custom', 'Minivan'), m('Ranger', 'Pick-up'),
    ],
  },
  { brand: 'Honda', models: [m('Civic', SD), m('City', SD), m('Jazz', HB), m('HR-V', SUV), m('CR-V', SUV), m('ZR-V', SUV), m('Accord', SD)] },
  {
    brand: 'Hyundai',
    models: [m('i10', HB), m('i20', HB), m('i30', HB), m('Accent', SD), m('Accent Blue', SD), m('Elantra', SD), m('Getz', HB), m('Bayon', SUV), m('Kona', SUV), m('Tucson', SUV), m('Santa Fe', SUV), m('Ioniq 5', SUV), m('Ioniq 6', SD)],
  },
  { brand: 'Jeep', models: [m('Renegade', SUV), m('Compass', SUV), m('Avenger', SUV), m('Grand Cherokee', SUV), m('Wrangler', SUV)] },
  { brand: 'Kia', models: [m('Picanto', HB), m('Rio', HB), m('Ceed', HB), m('Cerato', SD), m('Stonic', SUV), m('XCeed', CO), m('Niro', SUV), m('Sportage', SUV), m('Sorento', SUV), m('EV3', SUV), m('EV6', SUV)] },
  { brand: 'Land Rover', models: [m('Range Rover Evoque', SUV), m('Range Rover Velar', SUV), m('Range Rover Sport', SUV), m('Discovery Sport', SUV), m('Defender', SUV)] },
  { brand: 'Lexus', models: [m('UX', SUV), m('NX', SUV), m('RX', SUV), m('ES', SD)] },
  { brand: 'Mazda', models: [m('2', HB), m('3', HB), m('6', SD), m('CX-3', SUV), m('CX-30', SUV), m('CX-5', SUV)] },
  {
    brand: 'Mercedes-Benz',
    models: [m('A Serisi', HB), m('A Serisi Sedan', SD), m('C Serisi', SD), m('CLA', SD), m('E Serisi', SD), m('S Serisi', SD), ...list(SUV, ['GLA', 'GLB', 'GLC', 'GLE', 'EQA', 'EQB']), m('Vito', 'Minivan'), m('Citan', HT)],
  },
  { brand: 'MG', models: [m('ZS', SUV), m('ZS EV', SUV), m('HS', SUV), m('MG4', HB), m('Marvel R', SUV)] },
  { brand: 'Mini', models: [m('Cooper', HB), m('Countryman', SUV), m('Aceman', SUV)] },
  { brand: 'Mitsubishi', models: [m('Space Star', HB), m('ASX', SUV), m('Eclipse Cross', SUV), m('L200', 'Pick-up')] },
  { brand: 'Nissan', models: [m('Micra', HB), m('Note', HB), m('Juke', SUV), m('Qashqai', SUV), m('X-Trail', SUV), m('Leaf', HB), m('Navara', 'Pick-up')] },
  {
    brand: 'Opel',
    models: [m('Corsa', HB), m('Astra', HB), m('Astra Sedan', SD), m('Vectra', SD), m('Insignia', SD), m('Mokka', SUV), m('Crossland', SUV), m('Grandland', SUV), m('Frontera', SUV), m('Combo', HT)],
  },
  {
    brand: 'Peugeot',
    models: [m('206', HB), m('207', HB), m('208', HB), m('301', SD), m('308', HB), m('408', CO), m('508', SD), m('2008', SUV), m('3008', SUV), m('5008', SUV), m('Rifter', HT), m('Partner', HT), m('Bipper', HT)],
  },
  { brand: 'Porsche', models: [m('911', 'Coupe'), m('Macan', SUV), m('Cayenne', SUV), m('Taycan', SD), m('Panamera', SD)] },
  {
    brand: 'Renault',
    models: [
      m('Clio', HB), m('Megane', HB), m('Megane Sedan', SD), m('Fluence', SD), m('Taliant', SD), m('Symbol', SD), m('Laguna', SD),
      m('Captur', SUV), m('Austral', SUV), m('Kadjar', SUV), m('Koleos', SUV), m('Rafale', SUV), m('Megane E-Tech', SUV), m('Zoe', HB), m('Kangoo', HT), m('Express', HT), m('Trafic', 'Minivan'),
    ],
  },
  { brand: 'Seat', models: [m('Ibiza', HB), m('Leon', HB), m('Toledo', SD), m('Arona', SUV), m('Ateca', SUV), m('Tarraco', SUV)] },
  {
    brand: 'Skoda',
    models: [m('Fabia', HB), m('Scala', HB), m('Rapid', SD), m('Octavia', SD), m('Superb', SD), m('Kamiq', SUV), m('Karoq', SUV), m('Kodiaq', SUV), m('Elroq', SUV), m('Enyaq', SUV)],
  },
  { brand: 'Subaru', models: [m('XV', SUV), m('Forester', SUV), m('Outback', SW)] },
  { brand: 'Suzuki', models: [m('Swift', HB), m('Vitara', SUV), m('S-Cross', SUV), m('Jimny', SUV)] },
  { brand: 'Tesla', models: [m('Model 3', SD), m('Model Y', SUV)] },
  { brand: 'Tofaş', models: [m('Şahin', SD), m('Doğan', SD), m('Kartal', SW)] },
  { brand: 'Togg', models: [m('T10X', SUV), m('T10F', SD)] },
  {
    brand: 'Toyota',
    models: [
      m('Yaris', HB), m('Yaris Cross', SUV), m('Auris', HB), m('Corolla', SD), m('Corolla Hatchback', HB), m('C-HR', SUV), m('RAV4', SUV),
      m('Camry', SD), m('Land Cruiser', SUV), m('Hilux', 'Pick-up'), m('Proace City', HT), m('bZ4X', SUV),
    ],
  },
  {
    brand: 'Volkswagen',
    models: [
      m('Polo', HB), m('Golf', HB), m('Jetta', SD), m('Bora', SD), m('Passat', SD), m('Passat Variant', SW), m('Arteon', SD), m('T-Cross', SUV), m('T-Roc', SUV),
      m('Taigo', SUV), m('Tiguan', SUV), m('Touareg', SUV), m('ID.3', HB), m('ID.4', SUV), m('ID.7', SD), m('Caddy', HT), m('Transporter', 'Minivan'), m('Amarok', 'Pick-up'),
    ],
  },
  { brand: 'Volvo', models: [m('S60', SD), m('S90', SD), m('V60', SW), m('XC40', SUV), m('EX30', SUV), m('XC60', SUV), m('XC90', SUV)] },
];

export type CatalogHit = { brand: string; model: string; body: string };

const ELECTRIC = new Set([
  'Tesla', 'Togg', 'BYD:Atto 3', 'BYD:Seal', 'BYD:Dolphin', 'BYD:Seal U', 'BYD:Sealion 7', 'BYD:Atto 2', 'MG:MG4', 'MG:ZS EV', 'MG:Marvel R',
  'Cupra:Born', 'Audi:Q4 e-tron', 'Audi:Q8 e-tron', 'BMW:iX1', 'BMW:iX', 'BMW:i4', 'Dacia:Spring', 'Ford:Mustang Mach-E', 'Ford:Explorer EV',
  'Hyundai:Ioniq 5', 'Hyundai:Ioniq 6', 'Kia:EV3', 'Kia:EV6', 'Mercedes-Benz:EQA', 'Mercedes-Benz:EQB', 'Nissan:Leaf', 'Porsche:Taycan',
  'Renault:Megane E-Tech', 'Renault:Zoe', 'Skoda:Elroq', 'Skoda:Enyaq', 'Toyota:bZ4X', 'Volkswagen:ID.3', 'Volkswagen:ID.4', 'Volkswagen:ID.7',
  'Volvo:EX30', 'Fiat:Topolino',
]);

/** Model yalnızca elektrikli olarak satılıyorsa true döner. */
export function isElectricOnly(brand: string, model: string): boolean {
  return ELECTRIC.has(brand) || ELECTRIC.has(`${brand}:${model}`) || isElectricMoto(model);
}

/** Araç türüne göre seçilebilecek yakıt tipleri. Motosikletler benzinli veya elektriklidir. */
export function fuelsFor(kind: VehicleKind): FuelType[] {
  return kind === 'motosiklet' ? ['benzin', 'elektrik'] : ['benzin', 'dizel', 'lpg', 'hibrit', 'elektrik'];
}

export function fold(s: string): string {
  return s
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[ëé]/g, 'e')
    .replace(/[^a-z0-9]/g, '');
}

const hitsOf = (catalog: CatalogBrand[]): CatalogHit[] =>
  catalog.flatMap((b) => b.models.map((x) => ({ brand: b.brand, model: x.name, body: x.body })));

const CAR_HITS = hitsOf(CATALOG);
const MOTO_HITS = hitsOf(MOTO_CATALOG);

/** "egea", "fiat eg", "pcx" gibi aramaları marka+model üzerinde eşleştirir. */
export function searchCatalog(query: string, kind: VehicleKind = 'otomobil'): CatalogHit[] {
  const all = kind === 'motosiklet' ? MOTO_HITS : CAR_HITS;
  const words = query.split(/\s+/).map(fold).filter(Boolean);
  if (words.length === 0) return all;
  return all.filter((h) => {
    const hay = fold(`${h.brand} ${h.model}`);
    return words.every((w) => hay.includes(w));
  });
}

/** Katalogdaki model sayıları (rapor ve ayarlar ekranı için). */
export function catalogSize(): { otomobil: number; motosiklet: number } {
  return { otomobil: CAR_HITS.length, motosiklet: MOTO_HITS.length };
}

export function yearOptions(): number[] {
  const now = new Date().getFullYear() + 1;
  const out: number[] = [];
  for (let y = now; y >= 1990; y--) out.push(y);
  return out;
}
