// Türkiye'de satılan yaygın motosiklet marka ve modelleri.
// Kaynak: distribütör fiyat listeleri ve marka siteleri (Aralık 2026). Listede olmayanlar elle girilebilir.

import type { CatalogBrand, CatalogModel } from './catalog';

const m = (name: string, body: string): CatalogModel => ({ name, body });
const list = (body: string, names: string[]) => names.map((n) => m(n, body));

const SC = 'Scooter';
const NK = 'Naked';
const SP = 'Sport';
const ADV = 'Adventure';
const TR = 'Touring';
const EN = 'Enduro / Cross';
const CR = 'Cruiser';
const CUB = 'Cub';
const KL = 'Klasik';

export const MOTO_CATALOG: CatalogBrand[] = [
  {
    brand: 'Honda',
    models: [
      ...list(SC, ['PCX 125', 'Activa 125', 'Dio 110', 'SH125i', 'SH350i', 'Forza 250', 'Forza 350', 'ADV 350', 'X-ADV']),
      m('Wave 110', CUB),
      ...list(NK, ['CB125F', 'CB125R', 'CB500 Hornet', 'CB650R', 'CB750 Hornet']),
      ...list(SP, ['CBR250RR', 'CBR500R', 'CBR650R', 'CBR1000RR-R Fireblade']),
      ...list(ADV, ['NX500', 'NC750X', 'XL750 Transalp', 'CRF1100L Africa Twin']),
      m('CRF300L', EN),
      ...list(CR, ['Rebel 500', 'Rebel 1100']),
      m('GL1800 Gold Wing', TR),
    ],
  },
  {
    brand: 'Yamaha',
    models: [
      ...list(SC, ['NMAX 125', 'NMAX 155', 'XMAX 250', 'XMAX 300', 'TMAX 560', 'Tricity 125', "D'elight 125"]),
      m('YBR 125', KL),
      ...list(NK, ['MT-125', 'MT-25', 'MT-03', 'MT-07', 'MT-09']),
      ...list(SP, ['YZF-R125', 'YZF-R25', 'YZF-R3', 'YZF-R7', 'YZF-R1']),
      ...list(TR, ['Tracer 7', 'Tracer 9']),
      m('Ténéré 700', ADV),
      ...list(KL, ['XSR 125', 'XSR 700', 'XSR 900']),
    ],
  },
  {
    brand: 'Mondial',
    models: [
      ...list(SC, [
        'Exon 50', 'Exon 125', 'Argent 50', 'Wing 50i', 'Turismo 50i', '50 ZNU i', 'Rio 50', 'Jetmax 50', 'Lavinia Pro',
        'Lungo 125', 'Fury 110i', 'Travix 50i', 'Fuzion 125', 'Arven 125', 'Velomax', 'SFC Mini 50ec',
      ]),
      ...list(TR, ['125 Drift L', '50 UAG']),
      ...list(ADV, ['X-Treme Maxx 200i', 'X-Treme Maxx 250i']),
      ...list(SC, ['Bomber (Elektrikli)', 'Bella (Elektrikli)', 'Moneta (Elektrikli)', 'Pista (Elektrikli)']),
    ],
  },
  {
    brand: 'Kuba',
    models: [
      ...list(SC, [
        'Ege 50', 'Cristal 50', 'Brilliant 50ST', 'VN50 Grande', 'CG50 RX Pro', 'Sniper 50 Pro X', 'Çita 50RX Gold', 'Borelli 50',
        'XRS50', 'Bayberry 50', 'Newcity 50', 'Newlight 50', 'Newlight 125 Pro', 'Arome 125 Pro', 'NovaX 200', 'MT3 Pro X (Elektrikli)',
      ]),
      ...list(EN, ['KT125X', 'Race 125', 'Hussar 220 Pro']),
      ...list(TR, ['Terra 125', 'TK03']),
      ...list(CR, ['Superlight 125', 'KB50-9']),
      m('Kargo 180', 'Üç Tekerlekli'),
      m('Altera 400', 'ATV'),
    ],
  },
  {
    brand: 'RKS',
    models: [
      m('Rodos', CUB),
      ...list(SC, ['Parmida 50', 'Spontini 110', 'Icon 50 ST', 'Rosa 50 Pro', 'DES 125', 'SRX50', 'Freccia 150', 'Newlight Pro']),
      ...list(NK, ['125N', 'VRS 125']),
      ...list(TR, ['GTR50', 'RK125S', 'SRV 125', 'RK250S']),
      ...list(EN, ['RT250', 'RK250X']),
      ...list(SP, ['M250', 'SRK125R', 'SRK125S', 'SRK250RS', 'SRK250RR', 'RZ250S']),
      ...list(ADV, ['RZ125X', 'SRT900SX']),
      ...list(CR, ['Reale 125', 'SRV 250VS']),
    ],
  },
  {
    brand: 'Arora',
    models: [
      m('Kasırga Lux 50', CUB),
      ...list(SC, [
        'Freedom 50', 'Dazzle 50', 'Smart 50', 'Quantum 50', 'Safari 125', 'Bravo 50', 'Verano 50', 'Vesta 50', 'Jaguar 125',
        'Cappucino 50', 'Cappucino 125', 'Boss 50', 'Boss 125', 'Mojito 50', 'Mojito 125 Pro S', 'Max-T 125', 'Max Jet 125',
        'Beatrix 125', 'Max Pro 250',
      ]),
      ...list(TR, ['AR 50 CG', 'CG 100-8A', 'ARS 200', 'GT 250']),
      ...list(NK, ['MT 125', 'Jaguar 200', 'Beatrix 150', 'AR 125', 'Naked SK250']),
      ...list(SP, ['CK 250', 'GT 125', 'AR 251', 'Supersport GP250']),
      m('GS 525', ADV),
    ],
  },
  {
    brand: 'Bajaj',
    models: [
      ...list(NK, ['Pulsar N 125', 'Pulsar NS 125', 'Pulsar N 160', 'Pulsar NS 200', 'Pulsar N 250', 'Pulsar NS 400 Z']),
      ...list(SP, ['Pulsar RS 200', 'Pulsar F 250']),
      ...list(TR, ['Dominar D 250', 'Dominar D 400']),
      m('Boxer 150', KL),
    ],
  },
  {
    brand: 'TVS',
    models: [...list(SC, ['Callisto 110', 'Jupiter 110', 'Jupiter 125', 'NTorq 125']), m('Raider 125', NK), m('Apache RTR 200', SP)],
  },
  {
    brand: 'CFMoto',
    models: [
      ...list(NK, ['250NK', '450NK', '800NK']),
      ...list(SP, ['250SR', '450SR', '675SR-R']),
      ...list(ADV, ['250 Dual', '450MT', '800MT']),
      m('250CL-C', KL),
    ],
  },
  {
    brand: 'Voge',
    models: [
      ...list(SC, ['SR1', 'SR1 ADV', 'SR16 200', 'SR3', 'SR4', 'SR450X']),
      m('R125', NK),
      ...list(SP, ['250RR', 'RR525']),
      ...list(ADV, ['250GY', 'DS625X', 'DS800X', 'DS900X']),
      m('AC525X', KL),
    ],
  },
  {
    brand: 'Suzuki',
    models: [
      ...list(SC, ['Burgman Street 125', 'Burgman 200', 'Avenis 125']),
      ...list(NK, ['GSX-S125', 'GSX-8S', 'GSX-S1000']),
      ...list(SP, ['GSX-R125', 'GSX-8R', 'Hayabusa']),
      ...list(ADV, ['V-Strom 250SX', 'V-Strom 800DE', 'V-Strom 1050']),
    ],
  },
  {
    brand: 'Kawasaki',
    models: [
      ...list(NK, ['Z500', 'Z650', 'Z900', 'Z H2']),
      ...list(SP, ['Ninja 500', 'Ninja 650', 'Ninja ZX-6R', 'Ninja ZX-10R']),
      ...list(ADV, ['Versys 650', 'Versys 1000']),
      m('Vulcan S', CR),
      m('KLX 230', EN),
    ],
  },
  {
    brand: 'BMW Motorrad',
    models: [
      ...list(NK, ['G 310 R', 'F 900 R', 'S 1000 R']),
      ...list(ADV, ['G 310 GS', 'F 800 GS', 'F 900 GS', 'R 1300 GS']),
      ...list(TR, ['F 900 XR', 'R 1250 RT']),
      m('S 1000 RR', SP),
      ...list(SC, ['C 400 X', 'C 400 GT', 'CE 04 (Elektrikli)']),
      m('R nineT', KL),
    ],
  },
  {
    brand: 'KTM',
    models: [
      ...list(NK, ['125 Duke', '250 Duke', '390 Duke', '790 Duke', '990 Duke', '1390 Super Duke R']),
      ...list(ADV, ['390 Adventure', '890 Adventure', '1290 Super Adventure']),
      m('RC 390', SP),
      m('EXC 300', EN),
    ],
  },
  {
    brand: 'Ducati',
    models: [
      m('Monster', NK),
      m('Scrambler Icon', KL),
      ...list(ADV, ['Multistrada V2', 'Multistrada V4', 'DesertX']),
      ...list(SP, ['Panigale V2', 'Panigale V4']),
      m('Diavel V4', CR),
    ],
  },
  {
    brand: 'Triumph',
    models: [
      ...list(KL, ['Speed 400', 'Scrambler 400 X', 'Bonneville T120']),
      ...list(NK, ['Trident 660', 'Street Triple 765']),
      ...list(ADV, ['Tiger 660 Sport', 'Tiger 900']),
    ],
  },
  {
    brand: 'Harley-Davidson',
    models: [...list(CR, ['Nightster', 'Sportster S', 'Fat Boy', 'Street Bob']), m('Street Glide', TR), m('Pan America 1250', ADV)],
  },
  {
    brand: 'Benelli',
    models: [...list(ADV, ['TRK 251', 'TRK 502', 'TRK 502X', 'TRK 702']), ...list(NK, ['TNT 25', 'Leoncino 500', '752S'])],
  },
  {
    brand: 'Vespa',
    models: list(SC, ['Primavera 50', 'Primavera 125', 'Sprint S 125', 'GTS 300', 'Elettrica (Elektrikli)']),
  },
  {
    brand: 'Piaggio',
    models: list(SC, ['Liberty 125', 'Medley 125', 'Beverly 300', 'Beverly 400', 'MP3 400']),
  },
  {
    brand: 'Kymco',
    models: list(SC, ['Agility 125', 'Like 125', 'People S 125', 'DT X360', 'AK 550']),
  },
  {
    brand: 'SYM',
    models: list(SC, ['Symphony 125', 'Jet 14', 'ADX 125', 'Joymax Z 300', 'Maxsym TL 508']),
  },
];

/** Elektrikli olarak satılan motosiklet modelleri model adında "(Elektrikli)" taşır. */
export function isElectricMoto(model: string): boolean {
  return /elektrikli/i.test(model);
}
