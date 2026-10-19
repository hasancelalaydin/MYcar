// Türkiye pazarında yaygın marka ve modeller. Listede olmayan araçlar elle girilebilir.

export type CatalogModel = { name: string; body: string };
export type CatalogBrand = { brand: string; models: CatalogModel[] };

const m = (name: string, body: string): CatalogModel => ({ name, body });

export const CATALOG: CatalogBrand[] = [
  { brand: 'Audi', models: [m('A3', 'Sedan'), m('A4', 'Sedan'), m('A6', 'Sedan'), m('Q2', 'SUV'), m('Q3', 'SUV'), m('Q5', 'SUV')] },
  { brand: 'BMW', models: [m('1 Serisi', 'Hatchback'), m('3 Serisi', 'Sedan'), m('5 Serisi', 'Sedan'), m('X1', 'SUV'), m('X3', 'SUV'), m('X5', 'SUV')] },
  { brand: 'BYD', models: [m('Atto 3', 'SUV'), m('Seal', 'Sedan'), m('Dolphin', 'Hatchback'), m('Seal U', 'SUV')] },
  { brand: 'Chery', models: [m('Tiggo 4 Pro', 'SUV'), m('Tiggo 7 Pro', 'SUV'), m('Tiggo 8 Pro', 'SUV'), m('Omoda 5', 'SUV')] },
  { brand: 'Citroën', models: [m('C3', 'Hatchback'), m('C4', 'Hatchback'), m('C-Elysée', 'Sedan'), m('C5 Aircross', 'SUV'), m('Berlingo', 'Hafif Ticari')] },
  { brand: 'Dacia', models: [m('Sandero', 'Hatchback'), m('Sandero Stepway', 'Hatchback'), m('Duster', 'SUV'), m('Jogger', 'MPV'), m('Logan', 'Sedan')] },
  { brand: 'Fiat', models: [m('Egea', 'Sedan'), m('Egea Cross', 'Crossover'), m('Egea Hatchback', 'Hatchback'), m('Egea SW', 'Station Wagon'), m('Linea', 'Sedan'), m('Doblo', 'Hafif Ticari'), m('Fiorino', 'Hafif Ticari'), m('500', 'Hatchback'), m('Panda', 'Hatchback')] },
  { brand: 'Ford', models: [m('Fiesta', 'Hatchback'), m('Focus', 'Sedan'), m('Focus Hatchback', 'Hatchback'), m('Puma', 'SUV'), m('Kuga', 'SUV'), m('Courier', 'Hafif Ticari'), m('Connect', 'Hafif Ticari'), m('Ranger', 'Pick-up')] },
  { brand: 'Honda', models: [m('Civic', 'Sedan'), m('City', 'Sedan'), m('Jazz', 'Hatchback'), m('HR-V', 'SUV'), m('CR-V', 'SUV')] },
  { brand: 'Hyundai', models: [m('i10', 'Hatchback'), m('i20', 'Hatchback'), m('Accent Blue', 'Sedan'), m('Elantra', 'Sedan'), m('Bayon', 'SUV'), m('Kona', 'SUV'), m('Tucson', 'SUV')] },
  { brand: 'Kia', models: [m('Picanto', 'Hatchback'), m('Rio', 'Hatchback'), m('Ceed', 'Hatchback'), m('Stonic', 'SUV'), m('Sportage', 'SUV')] },
  { brand: 'Mercedes-Benz', models: [m('A Serisi', 'Hatchback'), m('C Serisi', 'Sedan'), m('E Serisi', 'Sedan'), m('GLA', 'SUV'), m('GLC', 'SUV'), m('Vito', 'Minivan')] },
  { brand: 'MG', models: [m('ZS', 'SUV'), m('HS', 'SUV'), m('MG4', 'Hatchback')] },
  { brand: 'Nissan', models: [m('Micra', 'Hatchback'), m('Juke', 'SUV'), m('Qashqai', 'SUV'), m('X-Trail', 'SUV')] },
  { brand: 'Opel', models: [m('Corsa', 'Hatchback'), m('Astra', 'Hatchback'), m('Astra Sedan', 'Sedan'), m('Insignia', 'Sedan'), m('Mokka', 'SUV'), m('Crossland', 'SUV'), m('Grandland', 'SUV'), m('Combo', 'Hafif Ticari')] },
  { brand: 'Peugeot', models: [m('208', 'Hatchback'), m('301', 'Sedan'), m('308', 'Hatchback'), m('408', 'Crossover'), m('2008', 'SUV'), m('3008', 'SUV'), m('5008', 'SUV'), m('Rifter', 'Hafif Ticari'), m('Partner', 'Hafif Ticari')] },
  { brand: 'Renault', models: [m('Clio', 'Hatchback'), m('Megane', 'Hatchback'), m('Megane Sedan', 'Sedan'), m('Fluence', 'Sedan'), m('Taliant', 'Sedan'), m('Symbol', 'Sedan'), m('Captur', 'SUV'), m('Austral', 'SUV'), m('Kadjar', 'SUV'), m('Kangoo', 'Hafif Ticari')] },
  { brand: 'Seat', models: [m('Ibiza', 'Hatchback'), m('Leon', 'Hatchback'), m('Arona', 'SUV'), m('Ateca', 'SUV')] },
  { brand: 'Cupra', models: [m('Formentor', 'SUV'), m('Leon', 'Hatchback'), m('Born', 'Hatchback')] },
  { brand: 'Skoda', models: [m('Fabia', 'Hatchback'), m('Scala', 'Hatchback'), m('Octavia', 'Sedan'), m('Superb', 'Sedan'), m('Kamiq', 'SUV'), m('Karoq', 'SUV'), m('Kodiaq', 'SUV')] },
  { brand: 'Suzuki', models: [m('Swift', 'Hatchback'), m('Vitara', 'SUV'), m('S-Cross', 'SUV')] },
  { brand: 'Tesla', models: [m('Model 3', 'Sedan'), m('Model Y', 'SUV')] },
  { brand: 'Togg', models: [m('T10X', 'SUV'), m('T10F', 'Sedan')] },
  { brand: 'Toyota', models: [m('Yaris', 'Hatchback'), m('Yaris Cross', 'SUV'), m('Corolla', 'Sedan'), m('Corolla Hatchback', 'Hatchback'), m('C-HR', 'SUV'), m('RAV4', 'SUV'), m('Hilux', 'Pick-up'), m('Proace City', 'Hafif Ticari')] },
  { brand: 'Volkswagen', models: [m('Polo', 'Hatchback'), m('Golf', 'Hatchback'), m('Jetta', 'Sedan'), m('Passat', 'Sedan'), m('T-Roc', 'SUV'), m('Taigo', 'SUV'), m('Tiguan', 'SUV'), m('Caddy', 'Hafif Ticari'), m('Transporter', 'Minivan')] },
  { brand: 'Volvo', models: [m('S60', 'Sedan'), m('S90', 'Sedan'), m('XC40', 'SUV'), m('XC60', 'SUV'), m('XC90', 'SUV')] },
];

export type CatalogHit = { brand: string; model: string; body: string };

const ELECTRIC = new Set(['Tesla', 'Togg', 'BYD:Atto 3', 'BYD:Seal', 'BYD:Dolphin', 'BYD:Seal U', 'MG:MG4', 'Cupra:Born']);

/** Model yalnızca elektrikli olarak satılıyorsa true döner. */
export function isElectricOnly(brand: string, model: string): boolean {
  return ELECTRIC.has(brand) || ELECTRIC.has(`${brand}:${model}`);
}

function fold(s: string): string {
  return s
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/ë/g, 'e')
    .replace(/[^a-z0-9]/g, '');
}

const ALL_HITS: CatalogHit[] = CATALOG.flatMap((b) =>
  b.models.map((x) => ({ brand: b.brand, model: x.name, body: x.body })),
);

/** "egea", "fiat eg", "clio" gibi aramaları marka+model üzerinde eşleştirir. */
export function searchCatalog(query: string): CatalogHit[] {
  const words = query.split(/\s+/).map(fold).filter(Boolean);
  if (words.length === 0) return ALL_HITS;
  return ALL_HITS.filter((h) => {
    const hay = fold(`${h.brand} ${h.model}`);
    return words.every((w) => hay.includes(w));
  });
}

export function yearOptions(): number[] {
  const now = new Date().getFullYear() + 1;
  const out: number[] = [];
  for (let y = now; y >= 1990; y--) out.push(y);
  return out;
}
