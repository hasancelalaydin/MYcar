// Araç kataloğu: modeller, yakıtlar ve yıllar Türkiye Sigorta Birliği'nin (TSB) Kasko Değer Listesi'nden
// üretilir (scripts/build-catalog.js). O listede bulunmayan güncel modeller catalog-ek.json dosyasındadır.
// Hiçbirinde olmayan araçlar elle girilebilir.

import catalogData from './catalog-data.json';
import extraData from './catalog-ek.json';
import type { FuelType, VehicleKind } from './types';

type CatalogModel = { name: string; fuels: FuelType[]; bodies: string[]; from: number; to: number };
type CatalogBrand = { brand: string; models: CatalogModel[] };

/** from ve to: modelin satıldığı yıllar; 0 ise o yönde sınır yoktur. */
export type CatalogHit = Omit<CatalogModel, 'name'> & { brand: string; model: string };
type IndexedHit = CatalogHit & { searchKey: string; modelKey: string };

const FIRST_YEAR = 1990;
/** TSB listesinin başladığı yıl. Satışa çıkış yılı bilinmeyen modellerde daha eski yıllar ancak istenirse gösterilir. */
const LIST_FIRST_YEAR = 2012;

// Boş aramada ilk gösterilen, Türkiye'de sık görülen modeller
const POPULAR: Record<VehicleKind, string[]> = {
  otomobil: ['Fiat Egea', 'Renault Clio', 'Renault Megane', 'Volkswagen Golf', 'Toyota Corolla', 'Hyundai i20', 'Togg T10X', 'Ford Focus'],
  motosiklet: ['Honda PCX 125', 'Yamaha NMAX 155', 'Honda CG 125', 'Bajaj Pulsar NS200', 'Yamaha XMAX 250 Tech Max', 'Kuba Çita 100', 'Mondial 125 MT', 'KTM 125 Duke'],
};

/** Kasa tipinin halk arasındaki adları: "egea sw", "passat variant" gibi aramalar da sonuç versin. */
const BODY_ALIAS: Record<string, string> = { 'Station Wagon': 'sw variant steyşın', Hatchback: 'hb sportback' };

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

function indexHits(catalogs: CatalogBrand[][], kind: VehicleKind): IndexedHit[] {
  const hits = catalogs
    .flat()
    .flatMap(({ brand, models }) =>
      models.map(({ name, ...rest }) => ({
        ...rest,
        brand,
        model: name,
        searchKey: [`${brand} ${name}`, ...rest.bodies, ...rest.bodies.map((b) => BODY_ALIAS[b] ?? '')].map(fold).join('|'),
        modelKey: fold(name),
      })),
    );
  // Kaynak listede iki ayrı yazımla geçen aynı model ("Z 500" / "Z-500") bir kez gösterilir; "+" ayrı bir sürümdür
  const seen = new Set<string>();
  const all = hits.filter((h) => {
    const key = fold(`${h.brand}/${h.model.replace(/\+/g, 'plus')}`);
    return seen.has(key) ? false : seen.add(key);
  });
  const popular = POPULAR[kind].flatMap((label) => all.filter((h) => `${h.brand} ${h.model}` === label));
  const rest = all.filter((h) => !popular.includes(h)).sort((a, b) => a.brand.localeCompare(b.brand, 'tr') || a.model.localeCompare(b.model, 'tr'));
  return [...popular, ...rest];
}

// Listeler büyük olduğundan (motosiklette 3.000'den fazla model) dizin ilk aramada kurulur, açılışı yavaşlatmaz
const cache: Partial<Record<VehicleKind, IndexedHit[]>> = {};
function hitsFor(kind: VehicleKind): IndexedHit[] {
  return (cache[kind] ??= indexHits([catalogData[kind] as CatalogBrand[], extraData[kind] as CatalogBrand[]], kind));
}

/** "egea", "fiat eg", "pcx", "egea sw" gibi aramaları marka, model ve kasa üzerinde eşleştirir. */
export function searchCatalog(query: string, kind: VehicleKind = 'otomobil'): CatalogHit[] {
  const words = query.split(/\s+/).map(fold).filter(Boolean);
  if (words.length === 0) return hitsFor(kind);
  const found = hitsFor(kind).filter((h) => words.every((w) => h.searchKey.includes(w)));
  // Önce adı aramayla başlayan modeller, sonra marka/model adında geçenler, en sonda yalnız kasa tipi eşleşenler
  const rank = (h: IndexedHit) => {
    const name = fold(`${h.brand} ${h.model}`);
    if (words.some((w) => h.modelKey.startsWith(w))) return 0;
    return words.some((w) => name.includes(w)) ? 1 : 2;
  };
  return found.sort((a, b) => rank(a) - rank(b));
}

export function findModel(brand: string, model: string, kind: VehicleKind): CatalogHit | undefined {
  return hitsFor(kind).find((h) => h.brand === brand && h.model === model);
}

/** Katalogdaki model sayıları. */
export function catalogSize(): Record<VehicleKind, number> {
  return { otomobil: hitsFor('otomobil').length, motosiklet: hitsFor('motosiklet').length };
}

/** Araç türüne göre seçilebilecek yakıt tipleri. Motosikletler benzinli veya elektriklidir. */
export function fuelsFor(kind: VehicleKind): FuelType[] {
  return kind === 'motosiklet' ? ['benzin', 'elektrik'] : ['benzin', 'dizel', 'lpg', 'hibrit', 'elektrik'];
}

/** Modelin yıl listesi kısa tutulduysa true: kullanıcı isterse 2012'den eski yılları da açabilir. */
export function hasOlderYears(hit?: Pick<CatalogHit, 'from' | 'to' | 'fuels'>): boolean {
  if (!hit || hit.from) return false;
  // Yalnızca elektrikli modeller 2012'den önce satılmıyordu; 2012'den önce biten modellerde liste zaten açıktır
  return !hit.fuels.every((f) => f === 'elektrik') && (!hit.to || hit.to > LIST_FIRST_YEAR);
}

/** Seçilebilecek model yılları; model verilirse yalnızca satıldığı yıllar. `older` eski yılları da ekler. */
export function yearOptions(hit?: Pick<CatalogHit, 'from' | 'to' | 'fuels'>, older = false): number[] {
  const newest = hit?.to || new Date().getFullYear() + 1;
  const short = hit && !older && !(hit.to && hit.to <= LIST_FIRST_YEAR);
  const oldest = hit?.from || (short ? LIST_FIRST_YEAR : FIRST_YEAR);
  const out: number[] = [];
  for (let y = newest; y >= oldest; y--) out.push(y);
  return out;
}

/** Yeni seçilen modelde bulunmayan yakıt veya yıl, modelin geçerli bir değerine çekilir. */
export function fitToModel(hit: CatalogHit, fuelType: FuelType, year: number): { fuelType: FuelType; year: number } {
  const years = yearOptions(hit, hasOlderYears(hit));
  return {
    fuelType: hit.fuels.includes(fuelType) ? fuelType : hit.fuels[0],
    year: years.includes(year) ? year : years[0],
  };
}
