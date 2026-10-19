// Opet'in resmi akaryakıt fiyat servisi (opet.com.tr/akaryakit-fiyatlari sayfasının kullandığı kaynak).
// Hem uygulama hem de web önizlemesindeki sunucu rotası (src/app/api/yakit+api.ts) bu dosyayı kullanır.

export const OPET_API = 'https://api.opet.com.tr/api/fuelprices/prices';

/** Opet il kodları (İstanbul iki bölgeye ayrılır). */
export const PROVINCES: [number, string][] = [
  [1, 'Adana'],
  [2, 'Adıyaman'],
  [3, 'Afyonkarahisar'],
  [4, 'Ağrı'],
  [68, 'Aksaray'],
  [5, 'Amasya'],
  [6, 'Ankara'],
  [7, 'Antalya'],
  [75, 'Ardahan'],
  [8, 'Artvin'],
  [9, 'Aydın'],
  [10, 'Balıkesir'],
  [74, 'Bartın'],
  [72, 'Batman'],
  [69, 'Bayburt'],
  [11, 'Bilecik'],
  [12, 'Bingöl'],
  [13, 'Bitlis'],
  [14, 'Bolu'],
  [15, 'Burdur'],
  [16, 'Bursa'],
  [17, 'Çanakkale'],
  [18, 'Çankırı'],
  [19, 'Çorum'],
  [20, 'Denizli'],
  [21, 'Diyarbakır'],
  [81, 'Düzce'],
  [22, 'Edirne'],
  [23, 'Elazığ'],
  [24, 'Erzincan'],
  [25, 'Erzurum'],
  [26, 'Eskişehir'],
  [27, 'Gaziantep'],
  [28, 'Giresun'],
  [29, 'Gümüşhane'],
  [30, 'Hakkari'],
  [31, 'Hatay'],
  [76, 'Iğdır'],
  [32, 'Isparta'],
  [34, 'İstanbul Anadolu'],
  [934, 'İstanbul Avrupa'],
  [35, 'İzmir'],
  [46, 'Kahramanmaraş'],
  [78, 'Karabük'],
  [70, 'Karaman'],
  [36, 'Kars'],
  [37, 'Kastamonu'],
  [38, 'Kayseri'],
  [71, 'Kırıkkale'],
  [39, 'Kırklareli'],
  [40, 'Kırşehir'],
  [79, 'Kilis'],
  [41, 'Kocaeli'],
  [42, 'Konya'],
  [43, 'Kütahya'],
  [44, 'Malatya'],
  [45, 'Manisa'],
  [47, 'Mardin'],
  [33, 'Mersin'],
  [48, 'Muğla'],
  [49, 'Muş'],
  [50, 'Nevşehir'],
  [51, 'Niğde'],
  [52, 'Ordu'],
  [80, 'Osmaniye'],
  [53, 'Rize'],
  [54, 'Sakarya'],
  [55, 'Samsun'],
  [56, 'Siirt'],
  [57, 'Sinop'],
  [58, 'Sivas'],
  [63, 'Şanlıurfa'],
  [73, 'Şırnak'],
  [59, 'Tekirdağ'],
  [60, 'Tokat'],
  [61, 'Trabzon'],
  [62, 'Tunceli'],
  [64, 'Uşak'],
  [65, 'Van'],
  [77, 'Yalova'],
  [66, 'Yozgat'],
  [67, 'Zonguldak'],
];

export const DEFAULT_PROVINCE = 934;

export function provinceName(code: number): string {
  return PROVINCES.find((p) => p[0] === code)?.[1] ?? 'İstanbul Avrupa';
}

export type LivePrices = { benzin?: number; dizel?: number; updatedAt: string };

type OpetDistrict = { prices?: { productShortName?: string; amount?: number }[] };

/** İldeki ilçeler arasından en düşük (merkez) pompa fiyatını alır. */
export function parseOpet(json: unknown): LivePrices | undefined {
  if (!Array.isArray(json)) return undefined;
  const min = (codes: string[]) => {
    let best: number | undefined;
    for (const d of json as OpetDistrict[]) {
      for (const p of d.prices ?? []) {
        if (!p.productShortName || !codes.includes(p.productShortName)) continue;
        if (typeof p.amount === 'number' && p.amount > 0 && p.amount < 1000 && (best === undefined || p.amount < best)) best = p.amount;
      }
    }
    return best;
  };
  const benzin = min(['KURS']);
  const dizel = min(['MT_ECO']) ?? min(['MT_ULT']);
  if (!benzin && !dizel) return undefined;
  return { benzin, dizel, updatedAt: new Date().toISOString() };
}

export async function fetchOpet(province: number, signal?: AbortSignal): Promise<LivePrices | undefined> {
  const res = await fetch(`${OPET_API}?ProvinceCode=${province}`, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) return undefined;
  return parseOpet(await res.json());
}
