#!/usr/bin/env node
// Araç kataloğunu Türkiye Sigorta Birliği'nin (TSB) aylık Kasko Değer Listesi'nden üretir.
//
//   1. https://www.tsb.org.tr/tr/kasko-deger-listesi adresinden güncel Excel dosyasını indir.
//   2. node scripts/build-catalog.js <dosya.xlsx> "Ekim 2026"
//
// Çıktı src/lib/catalog-data.json dosyasıdır; kasko bedelleri alınmaz. Listedeki tip adları dağınık
// olduğu için otomobillerde model ve kasa adları aşağıda tanımlanır: bir model ancak TSB'de karşılığı
// varsa kataloğa girer, yakıt seçenekleri ve model yılları da TSB tiplerinden türetilir.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUTPUT = path.join(__dirname, '..', 'src', 'lib', 'catalog-data.json');
const LIST_FIRST_YEAR = 2012;

// ---- Excel okuma (ek paket gerektirmez) ----------------------------------------------------------

function readZipEntry(file, wanted) {
  const buf = fs.readFileSync(file);
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('Geçerli bir xlsx dosyası değil.');
  let at = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < buf.readUInt16LE(eocd + 10); i++) {
    const nameLen = buf.readUInt16LE(at + 28);
    const name = buf.toString('utf8', at + 46, at + 46 + nameLen);
    if (name === wanted) {
      const local = buf.readUInt32LE(at + 42);
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + buf.readUInt32LE(at + 20));
      return (buf.readUInt16LE(at + 10) === 8 ? zlib.inflateRawSync(data) : data).toString('utf8');
    }
    at += 46 + nameLen + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
  }
  throw new Error(`${wanted} bulunamadı.`);
}

function readRows(file) {
  const xml = readZipEntry(file, 'xl/worksheets/sheet1.xml');
  const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  const rows = [];
  for (const row of xml.matchAll(/<x:row\b[^>]*>(.*?)<\/x:row>/gs)) {
    const cells = {};
    for (const c of row[1].matchAll(/<x:c\b([^>]*?)(?:\/>|>(.*?)<\/x:c>)/gs)) {
      const col = (c[1].match(/r="([A-Z]+)/) || [])[1];
      const value = ((c[2] || '').match(/<x:(?:t|v)[^>]*>(.*?)<\/x:(?:t|v)>/s) || [])[1];
      if (col && value !== undefined) cells[col] = decode(value);
    }
    rows.push(cells);
  }
  const header = rows[1];
  const yearCols = Object.keys(header).filter((k) => /^\d{4}$/.test(header[k]));
  return rows.slice(2).map((r) => ({
    brand: r.C,
    name: upper(r.D),
    years: yearCols.filter((k) => Number(r[k]) > 0).map((k) => Number(header[k])),
  }));
}

function upper(s) {
  return s
    .replace(/ı/g, 'i')
    .toUpperCase()
    .replace(/İ/g, 'I')
    .replace(/Ş/g, 'S')
    .replace(/Ğ/g, 'G')
    .replace(/Ü/g, 'U')
    .replace(/Ö/g, 'O')
    .replace(/Ç/g, 'C')
    .replace(/\s+/g, ' ')
    .trim();
}

const compact = (s) => s.replace(/\s/g, '');

// ---- Yakıt ve kasa tespiti -----------------------------------------------------------------------

const FUEL_ORDER = ['benzin', 'dizel', 'lpg', 'hibrit', 'elektrik'];

const STRONG_EV = /\bEVX?\d*\b|\bBEV\b|ELECTRIC|ELEKTRIK|ELETTRICA|FOLGORE|\d ?KWH\b|MENZIL|Z\.E\.|GEN-E\b|DS ?3.*E-TENSE/;
const HYBRID = /HYBRID|HIBRIT|IBRIDA|\bHEV\b|PHEV|MHEV|FHEV|E-?POWER|E-TECH|E:HEV|\b48V\b|E-?BOXER|\bMILD\b|\b\d{3}H\+?\b|RECHARGE|DM-?I\b|E-TENSE/;
const WEAK_EV = /\d ?KW\b|E-TRON/;
const COMBUSTION = /\d\.\d|TFSI|TSI|TDI|TIPTRONIC/;
const PETROL = /\bFSI\b|TFSI|\bTSI\b|FIRE\b|\bMPI\b|\bVTI\b|PURETECH|\bTCE\b|GDI\b|ECOBOOST|BENZIN|VVT|TWINAIR|MULTIAIR|\bLPG\b|DIG-T/;
const DIESEL = new RegExp(
  [
    '\\b(BLUE)?DCI\\b', '\\bTC?DI\\b', '\\bTDCI\\b', '\\bCDTI\\b', '\\bCDI\\b', 'HDI\\b', '\\bJTDM?\\b', '\\bM[.-]?JET', 'MULTI ?JET', '\\bMJT\\b',
    '\\bCRDI\\b', '\\bD-?4D\\b', '\\bI?-?DTEC\\b', 'SKY(ACTIV)?-?D\\b', '\\bBLUETEC\\b', '\\bE?-?XDI\\b', '\\bVCDI\\b', 'ECOBLUE', '\\bS?TDV\\d', '\\bSDV\\d', '\\bDTI\\b',
    '\\b[TES]D4\\b', 'DIESEL', 'DIZEL', '\\bDI-?D\\b', '\\b\\d{2,3}L?D[A]?\\b', '\\b\\d{3} D[A]?\\b', '\\b\\d\\.\\d ?D\\b', 'DRIVE\\d{2}D\\b', '\\bD[2-5]\\b', '\\bD\\d\\.\\d\\b',
  ].join('|'),
);

// Ticari araç tiplerinde motor çoğu zaman hiç yazmaz; bu sınıfta motor bilgisi yoksa dizel kabul edilir
const DIESEL_BY_DEFAULT = new Set(['Hafif Ticari', 'Minivan']);
const US_BRANDS = new Set(['Chevrolet', 'Chrysler', 'Dodge', 'GMC', 'Jeep', 'Lincoln']);

function fuelOfType(name, entry) {
  if (STRONG_EV.test(name)) return 'elektrik';
  if (HYBRID.test(name)) return 'hibrit';
  if (WEAK_EV.test(name) && !COMBUSTION.test(name)) return 'elektrik';
  if (DIESEL.test(name)) return 'dizel';
  if (!PETROL.test(name) && !/\d\.\d/.test(name) && DIESEL_BY_DEFAULT.has(entry.body) && !US_BRANDS.has(entry.brand)) return 'dizel';
  return 'benzin';
}

const BODY_TOKENS = [
  ['Sedan', /\bSEDAN\b|\b4D\b|\b4 KAPI\b/],
  ['Hatchback', /\bHB\b|HATCH?BACK|\b[35] KAPI\b|\b5K\b/],
  ['Station Wagon', /\bSW\b|WAGON|\bAVANT\b|\bVARIANT\b|SPORTS? ?TOURER|SPORTOURER|\bTS\b|\bCW\b|ESTATE|\bMCV\b|\bCOMBI\b/],
  ['Coupe', /\bCOUPE\b|\bKOUP\b/],
  ['Cabrio', /CABRIO|CONVERTIBLE|ROADST[AE]R|\bSPIDER\b|\bSPYDER\b/],
];
const TOKEN_BODIES = new Set(['Sedan', 'Hatchback', 'Station Wagon', 'Coupe']);

// ---- Otomobil markaları ve modelleri --------------------------------------------------------------
// Satır biçimi: Ad | Kasa | yakıt kısıtı (e: yalnız elektrik, h: yalnız hibrit) | desen
// Desen boşsa ad kullanılır. "~" ile başlayan desen boşluklu tip adında, diğerleri boşluksuz adın
// başında aranır; "$1" adı desendeki gruba göre oluşturur. İlk eşleşen satır kazanır.

const CARS = [
  ['Alfa Romeo', ['ALFA ROMEO'], `Giulietta|Hatchback
    Tonale|SUV
    MiTo|Hatchback
    Giulia|Sedan
    Stelvio|SUV||STEL?VIO
    Junior|SUV
    4C|Coupe
    159|Sedan`],
  ['Audi', ['AUDI'], `A6 e-tron|Sedan|e|A6.*E-TRON
    Q5 e-tron|SUV|e|Q5.*E-TRON
    Q8 e-tron|SUV|e|Q8.*E-TRON
    e-tron GT|Sedan|e|(RS|S)?E-TRONGT
    e-tron|SUV|e|(S)?E-TRON
    RS Q8|SUV||RSQ8
    RS Q3|SUV||RSQ3
    SQ5|SUV
    SQ7|SUV
    SQ8|SUV
    RS3|Hatchback
    RS4|Station Wagon
    RS5|Coupe
    RS6|Station Wagon
    RS7|Hatchback
    S3|Hatchback
    S4|Sedan
    S5|Coupe
    S6|Sedan
    S7|Hatchback
    S8|Sedan
    A1|Hatchback
    A3|Hatchback
    A4|Sedan
    A5|Coupe
    A6|Sedan
    A7|Hatchback
    A8|Sedan
    Q2|SUV
    Q3|SUV
    Q4 e-tron|SUV|e|Q4
    Q5|SUV
    Q6 e-tron|SUV|e|Q6
    Q7|SUV
    Q8|SUV
    TT|Coupe
    R8|Coupe`],
  ['BMW', ['BMW'], `1 Serisi|Hatchback||M?1\\d\\d
    2 Serisi|Coupe||M?2\\d\\d
    3 Serisi|Sedan||(M)?3\\d\\d
    4 Serisi|Coupe||M?4\\d\\d
    5 Serisi|Sedan||M?5\\d\\d
    6 Serisi|Coupe||M?6\\d\\d
    7 Serisi|Sedan||M?7\\d\\d
    8 Serisi|Coupe||M?8\\d\\d
    iX1|SUV|e
    iX2|SUV|e
    iX3|SUV|e
    iX|SUV|e
    i3|Hatchback|e
    i4|Sedan|e
    i5|Sedan|e
    i7|Sedan|e
    i8|Coupe|h
    X1|SUV
    X2|SUV
    X3|SUV
    X4|SUV
    X5|SUV
    X6|SUV
    X7|SUV
    XM|SUV|h
    Z4|Cabrio
    M2|Coupe
    M3|Sedan
    M4|Coupe
    M5|Sedan
    M6|Coupe
    M8|Coupe`],
  ['BYD', ['BYD'], `Seal U|SUV
    Sealion|SUV
    Seal|Sedan|e
    Atto 3|SUV|e|ATTO
    Dolphin|Hatchback|e
    Song|SUV
    Han|Sedan|e
    Tang|SUV|e|(BYD)?TANG
    Leopard|SUV
    Destroyer|Sedan`],
  ['Chery', ['CHERY'], `Tiggo $1|SUV||TIGGO(\\d)
    Tiggo|SUV
    Kimo|Hatchback
    Niche|Sedan
    Chance|Sedan
    Alia|Sedan
    Taxim|Sedan`],
  ['Chevrolet', ['CHEVROLET'], `Cruze|Sedan
    Aveo|Hatchback
    Camaro|Coupe
    Captiva|SUV
    Spark|Hatchback
    Trax|SUV
    Corvette|Coupe
    Tahoe|SUV
    Suburban|SUV
    Silverado|Pick-up
    Trailblazer|SUV
    Lacetti|Sedan
    Epica|Sedan
    Orlando|MPV
    Equinox|SUV`],
  ['Chrysler', ['CHRYSLER'], `300C|Sedan||300
    Pacifica|Minivan
    Grand Voyager|Minivan`],
  ['Jeep', ['CHRYSLER'], `Grand Cherokee|SUV||(JEEP)?GRANDCHEROKEE
    Renegade|SUV||(JEEP)?RENEGADE
    Compass|SUV||(JEEP)?COMPASS
    Avenger|SUV||(JEEP)?AVENGER
    Wrangler|SUV||(JEEP)?WRANGLER
    Cherokee|SUV||(JEEP)?CHEROKEE
    Gladiator|Pick-up||(JEEP)?GLADIATOR`],
  ['Citroën', ['CITROEN'], `Grand C4 Picasso|MPV||GRANDC4
    C3 Aircross|SUV||C3AIRCROSS
    C5 Aircross|SUV||C5AIRCROSS
    C4 Cactus|Crossover||C4CACTUS
    C4 Picasso|MPV||C4PICASSO
    C3 Picasso|MPV||C3PICASSO
    C4 X|Sedan||C4X
    e-C3 Aircross|SUV|e|E-C3AIRCROSS
    e-C5 Aircross|SUV|e|E-C5
    e-C3|Hatchback|e|E-C3
    e-C4|Hatchback|e|E-C4
    C-Elysée|Sedan||C-EL+[YI]+S+E
    C1|Hatchback
    C3|Hatchback
    C4|Hatchback
    C5|Sedan
    C8|Minivan
    Berlingo|Hafif Ticari
    Jumpy|Hafif Ticari
    Jumper|Hafif Ticari
    Nemo|Hafif Ticari
    SpaceTourer|Minivan`],
  ['Cupra', ['CUPRA'], `Formentor|SUV
    Leon|Hatchback
    Terramar|SUV
    Ateca|SUV
    Born|Hatchback|e`],
  ['Dacia', ['DACIA'], `Sandero Stepway|Hatchback||SANDEROSTEPWAY
    Sandero|Hatchback
    Duster|SUV
    Logan|Sedan
    Lodgy|MPV
    Jogger|MPV
    Dokker|Hafif Ticari
    Striker|SUV
    Spring|Hatchback|e`],
  ['DFSK', ['DFSK'], `Fengon|SUV
    E5|SUV
    Glory|SUV`],
  ['Dodge', ['DODGE/USA'], `Challenger|Coupe||CHALL[EA]NGER
    Charger|Sedan
    Durango|SUV
    RAM|Pick-up
    Journey|SUV`],
  ['DS', ['DS', 'CITROEN'], `DS 3|Hatchback||DS3
    DS 4|Hatchback||DS4
    DS 5|Hatchback||DS5
    DS 7|SUV||DS7
    DS 9|Sedan||DS9
    N°4|Hatchback||NO4
    N°8|SUV|e|NO8`],
  ['Fiat', ['TOFAS-FIAT', 'FIAT'], `Egea Cross|Crossover||EGEACROSS
    Egea|Sedan
    e-Doblo|Hafif Ticari|e|E-DOBLO
    e-Scudo|Hafif Ticari|e|E-SCUDO
    Doblo|Hafif Ticari||(MY)?DOBLO
    Fiorino|Hafif Ticari||(MY)?FIORINO
    Linea|Sedan||(MY)?LINEA
    Palio|Hatchback
    Albea|Sedan
    500e|Hatchback|e|500E
    500X|SUV
    500L|MPV
    500C|Cabrio
    500|Hatchback
    600e|SUV|e|600E
    600|SUV
    Pratico|Hafif Ticari
    Abarth 500|Hatchback||ABART
    Grande Punto|Hatchback||GRANDEPUNTO
    Punto|Hatchback
    Grande Panda|SUV||GRANDEPANDA
    Panda|Hatchback
    Bravo|Hatchback
    Ulysse|MPV
    Fullback|Pick-up|d
    124 Spider|Cabrio||124
    Freemont|SUV
    Scudo|Hafif Ticari
    Ducato|Hafif Ticari`],
  ['Ford', ['FORD', 'FORD /USA'], `Mustang Mach-E|SUV|e|MUSTANGMACH-E
    Mustang|Coupe
    Grand C-Max|MPV||GRANDC-MAX
    C-Max|MPV
    B-Max|MPV
    S-Max|MPV
    Galaxy|MPV
    Fiesta|Hatchback||(MY)?FIESTA
    Focus|Hatchback
    Mondeo|Sedan
    Kuga|SUV
    Puma|SUV
    EcoSport|SUV
    Edge|SUV
    Explorer|SUV
    Bronco|SUV
    Capri|SUV|e
    Escape|SUV
    Expedition|SUV
    Ka|Hatchback
    Fusion|Hatchback
    Ranger|Pick-up|d
    F-150|Pick-up||F-?150
    Tourneo Courier|Hafif Ticari||(E-)?TOURNEOCOURIER
    Tourneo Connect|Hafif Ticari||TOURNEOCONNECT
    Tourneo Custom|Minivan||(E-)?TOURNEOCUSTOM
    Transit Courier|Hafif Ticari||TRANSITCOURIER
    Transit Connect|Hafif Ticari||(TRANSIT|T\\.)CONNECT
    Transit Custom|Hafif Ticari||(E-)?(TRANSIT|T\\.)CUSTOM
    Transit|Hafif Ticari||(E-)?(TRANSIT|TRANS?\\.|TRA\\.|TR\\.)`],
  ['Honda', ['HONDA'], `Civic Type R|Hatchback||(CIVIC)?TYPE-?R
    Civic|Sedan
    CR-V|SUV
    Jazz|Hatchback
    HR-V|SUV
    City|Sedan
    Accord|Sedan
    CR-Z|Coupe
    ZR-V|SUV
    Honda e|Hatchback|e|HONDAE
    NSX|Coupe
    Prelude|Coupe`],
  ['Hyundai', ['HYUNDAI'], `Accent Blue|Sedan||ACCENTBLUE
    Accent Era|Sedan||ACCENTERA
    Accent|Sedan
    Santa Fe|SUV||SANTAFE
    Ioniq 5|Crossover|e|IONIQ5
    Ioniq 6|Sedan|e|IONIQ6
    Ioniq 9|SUV|e|IONIQ9
    Ioniq|Hatchback
    i10|Hatchback
    i20|Hatchback
    i30|Hatchback
    i40|Sedan
    ix20|MPV
    ix35|SUV
    ix55|SUV
    Elantra|Sedan
    Bayon|SUV
    Kona|SUV
    Tucson|SUV
    Getz|Hatchback
    Matrix|MPV
    Sonata|Sedan
    Inster|Hatchback|e
    Creta|SUV
    Staria|Minivan
    H-1|Hafif Ticari
    H350|Hafif Ticari`],
  ['Isuzu', ['ISUZU'], `D-Max|Pick-up|d`],
  ['Jaguar', ['JAGUAR'], `XE|Sedan
    XF|Sedan
    XJ|Sedan
    XK|Coupe
    F-Pace|SUV
    E-Pace|SUV
    I-Pace|SUV|e
    F-Type|Coupe||F-?TYPE`],
  ['KG Mobility', ['KGMOBILITY'], `Musso|Pick-up
    Torres EVX|SUV|e|TORRESEVX
    Torres|SUV
    Korando|SUV
    Tivoli|SUV
    Rexton|SUV
    Actyon|SUV`],
  ['Kia', ['KIA'], `Sportage|SUV
    XCeed|Crossover
    ProCeed|Hatchback||PROC
    Ceed|Hatchback
    Rio|Hatchback
    Stonic|SUV
    Cerato|Sedan
    Sorento|SUV
    Picanto|Hatchback
    Niro|SUV
    Venga|MPV
    Soul|Crossover
    Seltos|SUV
    Stinger|Sedan
    Optima|Sedan
    EV2|SUV|e
    EV3|SUV|e
    EV6|SUV|e
    EV9|SUV|e`],
  ['Lada', ['LADA'], `Niva|SUV||(LADA)?4X4
    Priora|Sedan
    Kalina|Hatchback
    Vesta|Sedan`],
  ['Land Rover', ['LAND ROVER'], `Discovery Sport|SUV||DISCOVERYSPORT
    Discovery|SUV
    Defender|SUV
    Freelander|SUV`],
  ['Land Rover', ['RANGE ROVER'], `Range Rover Evoque|SUV||EVOQUE
    Range Rover Velar|SUV||VELAR
    Range Rover Sport|SUV||SPORT
    Range Rover|SUV||\\d`],
  ['Lexus', ['LEXUS'], `LBX|SUV|h
    UX|SUV|he
    NX|SUV
    RX|SUV
    RZ|SUV|e
    LX|SUV
    ES|Sedan
    GS|Sedan
    IS|Sedan
    LS|Sedan
    CT|Hatchback|h
    LC|Coupe
    RC|Coupe
    LM|Minivan|h`],
  ['Mazda', ['MAZDA'], `Mazda2|Hatchback||~^2\\s
    Mazda3|Hatchback||~^3\\s
    Mazda5|MPV||~^5\\s
    Mazda6|Sedan||~^6\\s
    CX-30|SUV
    CX-3|SUV
    CX-5|SUV
    CX-60|SUV
    CX-90|SUV
    CX-9|SUV
    MX-30|SUV|e
    MX-5|Cabrio||MX-?5
    BT-50|Pick-up|d`],
  ['Mercedes-Benz', ['MERCEDES'], `EQA|SUV|e
    EQB|SUV|e
    EQC|SUV|e
    EQE|Sedan|e
    EQS|Sedan|e
    EQV|Minivan|e
    GLA|SUV||(AMG)?GLA
    GLB|SUV||(AMG)?GLB
    GLC|SUV||(AMG)?GLC
    GLE|SUV||(AMG)?GLE
    GLK|SUV
    GLS|SUV||(AMG)?GLS
    GL Serisi|SUV||GL\\d
    ML Serisi|SUV||ML\\d
    R Serisi|MPV||R\\d
    G Serisi|SUV||(AMG)?G\\d
    CLA|Sedan||(AMG)?CLA
    CLE|Coupe
    CLS|Sedan||(AMG)?CLS
    CL Serisi|Coupe||CL\\d
    SLC|Cabrio
    SLK|Cabrio
    SLS AMG|Coupe||SLS
    SL|Cabrio||(AMG)?SL
    AMG GT|Coupe||(AMG)?GT
    A Serisi|Hatchback||(AMG)?A\\d
    B Serisi|MPV||B\\d
    C Serisi|Sedan||(AMG)?C\\d
    E Serisi|Sedan||(AMG)?E\\d
    S Serisi|Sedan||(AMG)?S\\d
    V Serisi|Minivan||V(\\d|KLASSE|CLASSE)
    X Serisi|Pick-up||X\\d
    Vito|Hafif Ticari
    Viano|Minivan
    Citan|Hafif Ticari
    eSprinter|Hafif Ticari|e|E-?SPRINTER
    Sprinter|Hafif Ticari||SPR?INTER`],
  ['MG', ['MG'], `MG3|Hatchback
    MG4|Hatchback|e
    MG5|Station Wagon|e
    MG7|Sedan
    eHS|SUV|h|EHS
    HS|SUV
    ZS|SUV
    Marvel R|SUV|e|MARVEL
    Cyberster|Cabrio|e`],
  ['Mini', ['MINI'], `Countryman|SUV||~COUNTRYMAN
    Clubman|Station Wagon||~CLUBMAN
    Paceman|SUV||~PACEMAN
    Aceman|SUV|e|~ACEMAN
    Cooper|Hatchback||~.`],
  ['Mitsubishi', ['MITSUBISHI'], `L200|Pick-up|d
    ASX|SUV
    Eclipse Cross|SUV
    Lancer|Sedan
    Colt|Hatchback
    Space Star|Hatchback
    Attrage|Sedan
    Pajero|SUV
    Outlander|SUV`],
  ['Nissan', ['NISSAN'], `Qashqai|SUV||(MC)?QASHQAI
    Juke|SUV
    X-Trail|SUV
    Micra|Hatchback
    Note|Hatchback
    Pulsar|Hatchback
    Leaf|Hatchback|e
    Navara|Pick-up|d
    NP300|Pick-up|d
    Townstar|Hafif Ticari
    Primastar|Hafif Ticari
    GT-R|Coupe
    400Z|Coupe
    Patrol|SUV
    Pathfinder|SUV
    Sentra|Sedan`],
  ['Opel', ['OPEL'], `Corsa-e|Hatchback|e|CORSA-E
    Mokka-e|SUV|e|MOKKA-E
    Astra-e|Hatchback|e|ASTRA-E
    Zafira-e|Minivan|e|ZAFIRA-E
    Frontera-e|SUV|e|FRONTERA-E
    Astra|Hatchback
    Corsa|Hatchback
    Insignia|Sedan
    Combo|Hafif Ticari
    Grandland|SUV
    Mokka|SUV
    Crossland|SUV
    Frontera|SUV
    Zafira|MPV
    Meriva|MPV
    Adam|Hatchback
    Cascada|Cabrio
    Antara|SUV
    Ampera|Hatchback|e
    Vivaro|Hafif Ticari
    Movano|Hafif Ticari`],
  ['Peugeot', ['PEUGEOT'], `e-208|Hatchback|e|E-208
    e-2008|SUV|e|E-2008
    e-308|Hatchback|e|E-308
    e-3008|SUV|e|E-3008
    e-5008|SUV|e|E-5008
    e-Partner|Hafif Ticari|e|E-PARTNER
    2008|SUV
    3008|SUV
    5008|SUV
    4007|SUV
    107|Hatchback
    206|Hatchback
    207|Hatchback
    208|Hatchback
    301|Sedan
    308|Hatchback
    407|Sedan
    408|Crossover
    508|Sedan
    RCZ|Coupe
    Partner|Hafif Ticari
    Rifter|MPV
    Bipper|Hafif Ticari
    Traveller|Minivan
    Expert|Hafif Ticari
    Boxer|Hafif Ticari`],
  ['Porsche', ['PORSCHE'], `911|Coupe||911|CARRERA
    718 Cayman|Coupe||(718)?CAYMAN
    718 Boxster|Cabrio||(718)?BOXSTER
    Panamera|Sedan||PAN[AE]MERA
    Cayenne|SUV
    Macan|SUV
    Taycan|Sedan|e`],
  ['Renault', ['RENAULT (OYAK)', 'RENAULT'], `Megane E-Tech|Hatchback|e|MEGANEE-TECH
    Scenic E-Tech|SUV|e|SCENICE-TECH
    Kangoo E-Tech|Hafif Ticari|e|KANGOOE-TECH
    Clio|Hatchback
    Megane|Hatchback
    Fluence|Sedan
    Symbol|Sedan
    Taliant|Sedan
    Talisman|Sedan
    Latitude|Sedan||LATITU[DT]E
    Laguna|Sedan
    Boreal|SUV
    Captur|SUV
    Kadjar|SUV
    Koleos|SUV
    Austral|SUV
    Rafale|SUV
    Duster|SUV
    Arkana|SUV
    Grand Scenic|MPV||GRANDSCENIC
    Scenic|MPV
    Espace|MPV||(GRAND)?ESPACE
    Zoe|Hatchback|e
    5 E-Tech|Hatchback|e|R5
    Kangoo|Hafif Ticari
    Express|Hafif Ticari
    Trafic|Hafif Ticari
    Master|Hafif Ticari`],
  ['Seat', ['SEAT'], `Ibiza|Hatchback
    Leon|Hatchback
    Ateca|SUV
    Arona|SUV
    Toledo|Sedan
    Altea|MPV
    Tarraco|SUV
    Alhambra|MPV||ALHAMB?RA`],
  ['Skoda', ['SKODA'], `Octavia|Sedan
    Superb|Sedan
    Fabia|Hatchback
    Rapid|Sedan
    Yeti|SUV
    Kodiaq|SUV
    Karoq|SUV
    Scala|Hatchback
    Kamiq|SUV
    Roomster|MPV
    Enyaq|SUV|e
    Elroq|SUV|e
    Citigo|Hatchback`],
  ['Smart', ['SMART'], `ForTwo|Hatchback||(SMART)?FORTWO
    ForFour|Hatchback||(SMART)?FORFOUR
    Smart #1|SUV|e|(SMART)?#?1`],
  ['SsangYong', ['SSANGYONG'], `Korando|SUV
    Tivoli|SUV
    Rexton|SUV
    Actyon|SUV
    XLV|SUV
    Musso|Pick-up
    Rodius|Minivan
    Kyron|SUV
    Torres|SUV`],
  ['Subaru', ['SUBARU'], `Forester|SUV
    XV|SUV
    Crosstrek|SUV
    Outback|Station Wagon
    Impreza|Hatchback
    Legacy|Sedan
    Levorg|Station Wagon
    Solterra|SUV|e
    BRZ|Coupe`],
  ['Suzuki', ['SUZUKI'], `SX4 S-Cross|SUV||SX4S-CROSS
    Grand Vitara|SUV||GRANDVITARA
    S-Cross|SUV
    Across|SUV
    SX4|SUV
    Vitara|SUV
    Swift|Hatchback
    Jimny|SUV
    Baleno|Hatchback
    Splash|Hatchback
    Alto|Hatchback
    Celerio|Hatchback
    Ignis|Hatchback
    Kizashi|Sedan`],
  ['Tesla', ['TESLA'], `Model 3|Sedan|e|MODEL3
    Model Y|SUV|e|MODELY
    Model S|Sedan|e|MODELS
    Model X|SUV|e|MODELX`],
  ['Togg', ['TOGG'], `T10X|SUV|e
    T10F|Sedan|e`],
  ['Toyota', ['TOYOTA'], `Corolla Cross|SUV
    Corolla|Sedan
    Yaris Cross|SUV
    Yaris|Hatchback
    Auris|Hatchback
    C-HR|SUV
    Avensis|Sedan
    RAV4|SUV
    Hilux|Pick-up|d
    Proace City|Hafif Ticari
    Proace|Hafif Ticari
    Verso|MPV
    Land Cruiser|SUV
    Urban Cruiser|SUV
    Prius|Hatchback|h
    Camry|Sedan
    GT86|Coupe
    Supra|Coupe
    Highlander|SUV||HIGHL[AI]NDER
    Hiace|Hafif Ticari`],
  ['Volkswagen', ['VOLKSWAGEN'], `ID. Buzz|Minivan|e|ID\\.?BUZZ
    ID.3|Hatchback|e|ID[.-]?3
    ID.4|SUV|e|ID[.-]?4
    ID.5|SUV|e|ID[.-]?5
    ID.6|SUV|e|ID[.-]?6
    ID.7|Sedan|e|ID[.-]?7
    e-up!|Hatchback|e|E-UP
    Passat CC|Sedan||(PASSAT)?CC
    Passat|Sedan
    Tiguan Allspace|SUV
    Tiguan|SUV
    Golf|Hatchback
    Polo|Hatchback
    Jetta|Sedan
    T-Cross|SUV
    T-Roc|SUV
    Taigo|SUV
    Tayron|SUV
    Touareg|SUV||TOUAREG|TOURAEG
    Teramont|SUV
    Taos|SUV
    Arteon|Sedan
    Phaeton|Sedan
    Scirocco|Coupe
    Beetle|Hatchback||(THE)?BEETLE
    Eos|Cabrio
    Touran|MPV
    Sharan|MPV
    up!|Hatchback||UP
    Amarok|Pick-up|d
    Caddy|Hafif Ticari||(CROSS)?CADDY
    Transporter|Hafif Ticari||(T\\.PORTER|TRANSPORTER)
    Caravelle|Minivan
    Multivan|Minivan
    California|Minivan||(GRAND)?CALIFORNIA
    Crafter|Hafif Ticari`],
  ['Volvo', ['VOLVO'], `XC40|SUV
    XC60|SUV
    XC70|Station Wagon
    XC90|SUV
    EX30|SUV|e
    EX40|SUV|e
    EC40|SUV|e
    ES90|Sedan|e
    C40|SUV|e
    S40|Sedan
    S60|Sedan
    S80|Sedan
    S90|Sedan
    V40|Hatchback
    V50|Station Wagon
    V60|Station Wagon
    V70|Station Wagon
    V90|Station Wagon
    C30|Hatchback
    C70|Cabrio`],
  ['Alpine', ['ALPINE'], `A110|Coupe
    A290|Hatchback|e
    A390|SUV|e`],
  ['Aston Martin', ['ASTON MARTIN'], `DBX|SUV
    DBS|Coupe
    DB9|Coupe
    DB11|Coupe
    DB12|Coupe
    Rapide|Sedan
    Vantage|Coupe||(V8|V12)?VANTAGE
    Vanquish|Coupe
    Virage|Coupe`],
  ['Bentley', ['BENTLEY'], `Bentayga|SUV
    Flying Spur|Sedan||(CONTINENTAL)?FLYINGSPUR
    Continental|Coupe
    Mulsanne|Sedan`],
  ['Cadillac', ['CADILLAC'], `Escalade|SUV
    CT6|Sedan
    CTS|Sedan
    SRX|SUV
    XT5|SUV
    Lyriq|SUV|e`],
  ['Daihatsu', ['DAIHATSU'], `Materia|Hatchback
    Terios|SUV`],
  ['Ferrari', ['FERRARI'], `12Cilindri|Coupe
    296|Coupe|h
    458|Coupe
    488|Coupe
    599|Coupe
    812|Coupe
    849 Testarossa|Coupe|h|849
    Amalfi|Coupe
    California|Cabrio
    F8|Coupe
    F12|Coupe
    FF|Coupe
    GTC4Lusso|Coupe
    Portofino|Cabrio
    Purosangue|SUV
    Roma|Coupe
    SF90|Coupe|h`],
  ['Fisker', ['FISKER'], `Karma|Sedan|h`],
  ['Forthing', ['FORTHING'], `T5 Evo|SUV||T5
    U-Tour|MPV||M4`],
  ['Geely', ['GEELY'], `Emgrand|Sedan
    FC|Sedan`],
  ['GMC', ['GMC'], `Acadia|SUV
    Canyon|Pick-up
    Hummer EV|Pick-up|e|HUMMER
    Savana|Minivan
    Sierra|Pick-up
    Terrain|SUV
    Yukon|SUV`],
  ['Hongqi', ['HONGQI'], `E-HS9|SUV|e
    H9|Sedan`],
  ['Ikco', ['IKCO'], `Soren|Sedan||(SAMAND)?SOREN
    Samand|Sedan
    Dena|Sedan`],
  ['Infiniti', ['INFINITI'], `EX|SUV
    FX|SUV
    G Serisi|Sedan||GS?\\d
    M Serisi|Sedan||M\\d
    Q30|Hatchback
    Q50|Sedan
    Q60|Coupe
    QX70|SUV
    QX80|SUV`],
  ['Jaecoo', ['JAECOO'], `Jaecoo 7|SUV||7`],
  ['Lamborghini', ['LAMBORGHINI'], `Aventador|Coupe
    Gallardo|Coupe
    Huracan|Coupe
    Revuelto|Coupe|h
    Temerario|Coupe|h
    Urus|SUV`],
  ['Lancia', ['LANCIA'], `Delta|Hatchback
    Thema|Sedan
    Voyager|Minivan
    Ypsilon|Hatchback`],
  ['Leapmotor', ['LEAPMOTOR'], `T03|Hatchback|e`],
  ['Lincoln', ['LINCOLN'], `Aviator|SUV
    MKC|SUV
    MKT|SUV
    Nautilus|SUV
    Navigator|SUV`],
  ['Lotus', ['LOTUS'], `Eletre|SUV|e
    Elise|Coupe
    Emira|Coupe
    Evora|Coupe
    Exige|Coupe`],
  ['Lucid', ['LUCID'], `Air|Sedan|e|AIR|GRANDTOURING`],
  ['Lynk & Co', ['LYNK-CO'], `01|SUV|h`],
  ['Maserati', ['MASERATI'], `Ghibli|Sedan
    GranTurismo|Coupe||GRANTURISMO
    GranCabrio|Cabrio||GRANCABRIO
    Grecale|SUV
    Levante|SUV
    MC20|Coupe
    Quattroporte|Sedan||QUATTROPO?RTE`],
  ['Maxus', ['MAXUS'], `e-Deliver $1|Hafif Ticari|e|E-DELIVER(\\d)
    Deliver $1|Hafif Ticari|d|DELIVER(\\d)`],
  ['McLaren', ['MCLAREN'], `620R|Coupe
    720S|Coupe
    750S|Coupe
    GT|Coupe`],
  ['Neta', ['NETA'], `U|SUV|e`],
  ['Omoda', ['OMODA', 'CHERY'], `Omoda 5|SUV||OMODA5
    Omoda 7|SUV||OMODA7`],
  ['Ora', ['ORA'], `Good Cat|Hatchback|e|GOODCAT`],
  ['Polestar', ['POLESTAR'], `Polestar 2|Sedan|e|2`],
  ['Proton', ['PROTON'], `Gen-2|Sedan||GEN2
    Perdana|Sedan
    Saga|Sedan
    Savvy|Hatchback||SAVV?Y
    Waja|Sedan`],
  ['Ravon', ['RAVON'], `R4|Sedan`],
  ['Rolls-Royce', ['ROLLS-ROYCE'], `Cullinan|SUV
    Dawn|Cabrio
    Ghost|Sedan
    Phantom|Sedan
    Spectre|Coupe|e
    Wraith|Coupe`],
  ['Saab', ['SAAB'], `9-3|Sedan
    9-5|Sedan`],
  ['Seres', ['SERES', 'DFSK'], `Seres 3|SUV|e|3`],
  ['Skywell', ['SKYWELL'], `ET5|SUV|e`],
  ['SWM', ['SWM'], `G01F|SUV
    G01|SUV
    G03F|SUV
    G05|SUV
    X30L|MPV|e`],
  ['Tata', ['TATA'], `Indigo|Sedan
    Manza|Sedan
    Marina|Station Wagon
    Vista|Hatchback
    Xenon|Pick-up|d`],
  ['Voyah', ['VOYAH'], `Dream|Minivan|he
    Free|SUV|he`],
  ['Xpeng', ['XPENG'], `G3|SUV|e`],
];

const NO_LPG = new Set(['Alpine', 'Aston Martin', 'Bentley', 'Ferrari', 'Lamborghini', 'Lotus', 'Maserati', 'McLaren', 'Porsche', 'Rolls-Royce']);
const SPORT_NAME = /^(M\d|RS|S\d$|SQ\d|AMG|SLS|Civic Type R)/;

// Hem içten yanmalı hem elektrikli sürümü bulunan modeller. TSB'de "ELEKTRIKLI" kelimesi elektrikli donanımlar için de
// geçtiğinden ("COROLLA LIFE ELEKTRIKLI"), karışık modellerde elektrik yalnızca bu listedekilerde kabul edilir.
const MIXED_EV = new Set([
  'Alfa Romeo/Junior', 'BYD/Seal U', 'BYD/Song', 'Fiat/Grande Panda', 'Ford/Explorer', 'Ford/Puma', 'Ford/Tourneo Courier',
  'Ford/Tourneo Custom', 'Ford/Transit', 'Ford/Transit Courier', 'Ford/Transit Custom', 'Hyundai/Ioniq', 'Hyundai/Kona',
  'Jeep/Avenger', 'KG Mobility/Musso', 'Kia/Niro', 'Maserati/GranCabrio', 'Maserati/GranTurismo', 'Maserati/Grecale', 'MG/ZS',
  'Mini/Cooper', 'Mini/Countryman', 'Nissan/Townstar', 'Opel/Combo', 'Opel/Corsa', 'Opel/Grandland', 'Opel/Mokka',
  'Porsche/Cayenne', 'Porsche/Macan',
]);

// Listeden önceki nesilleri de yollarda olan adlar: bunlarda başlangıç yılı sınırlanmaz
const REUSED_NAMES = new Set([
  '124 Spider', '8 Serisi', 'A110', 'Bronco', 'Baleno', 'Durango', 'Expedition', 'Express', 'HR-V', 'Ignis',
  'NSX', 'Prelude', 'Puma', 'Silverado', 'Supra', 'Terrain', 'Trailblazer', 'Ulysse', 'V Serisi',
]);
const FIRST_RELIABLE_YEAR = 2017;
const DISCONTINUED_AFTER = 5;
const MIN_LISTED_YEARS = 3;

// TSB listesi 2012 ve sonrasını kapsar; yollarda hâlâ sık görülen eski modeller elle eklenir (ad, kasa, yakıt)
const OLD_MODELS = {
  Tofaş: ['Şahin,Sedan,BL', 'Doğan,Sedan,BL', 'Kartal,Station Wagon,BL', 'Serçe,Sedan,BL'],
  Fiat: ['Tempra,Sedan,BDL', 'Uno,Hatchback,BDL', 'Tipo,Hatchback,BDL', 'Siena,Sedan,BDL', 'Marea,Sedan,BDL'],
  Renault: ['R9,Sedan,BDL', 'R11,Hatchback,BL', 'R12 Toros,Sedan,BL', 'R19,Sedan,BDL', 'R21,Sedan,BDL'],
  Opel: ['Vectra,Sedan,BDL', 'Kadett,Hatchback,BDL', 'Tigra,Coupe,BL'],
  Ford: ['Escort,Sedan,BDL'],
  Volkswagen: ['Bora,Sedan,BDL', 'Vento,Sedan,BDL'],
  Hyundai: ['Excel,Sedan,BL', 'Coupe,Coupe,BL', 'Starex,Minivan,BDL'],
  Honda: ['Integra,Coupe,BL'],
  Kia: ['Shuma,Sedan,BL', 'Sephia,Sedan,BL', 'Carnival,Minivan,BDL', 'Carens,MPV,BDL'],
  Lada: ['Samara,Sedan,BL'],
  Mazda: ['323,Sedan,BDL', '626,Sedan,BDL'],
  Nissan: ['Primera,Sedan,BDL', 'Almera,Sedan,BDL'],
  Peugeot: ['106,Hatchback,BDL', '306,Hatchback,BDL', '406,Sedan,BDL'],
  Toyota: ['Carina,Sedan,BDL'],
};
const FUEL_LETTERS = { B: 'benzin', D: 'dizel', L: 'lpg', e: 'elektrik', h: 'hibrit', d: 'dizel' };

function parseCars(spec) {
  return spec.split('\n').map((line) => {
    const [name, body, only, ...rest] = line.trim().split('|');
    const raw = rest.join('|') || compact(upper(name)).replace(/[.+!()]/g, (c) => `\\${c}`);
    const spaced = raw.startsWith('~');
    return { name, body, only, spaced, re: spaced ? new RegExp(raw.slice(1)) : new RegExp(`^(?:${raw})`) };
  });
}

function addType(models, key, entry, row, spacedName) {
  const m = (models[key] ??= { name: entry.name, body: entry.body, bodies: new Set(), fuels: new Set(), years: new Set(), only: entry.only, brand: entry.brand });
  m.fuels.add(fuelOfType(spacedName, entry));
  if (/LPG/.test(spacedName)) m.fuels.add('lpg');
  for (const y of row.years) m.years.add(y);
  if (TOKEN_BODIES.has(entry.body)) {
    for (const [body, re] of BODY_TOKENS) if (re.test(spacedName)) m.bodies.add(body);
  }
}

const rejectedEv = [];

function modelFuels(m, lastYear) {
  if (m.only) return new Set(m.only.split('').map((c) => FUEL_LETTERS[c]));
  const fuels = new Set(m.fuels);
  if (fuels.size > 1 && fuels.has('elektrik') && !MIXED_EV.has(`${m.brand}/${m.name}`)) {
    fuels.delete('elektrik');
    rejectedEv.push(`${m.brand} ${m.name}`);
  }
  // Erken satıştan kalkan modellerde listede yalnızca dizel kalmış olabilir; benzinli sürümleri 2012'den önce satılmıştır
  if (lastYear <= 2018 && fuels.has('dizel') && !fuels.has('benzin')) fuels.add('benzin');
  const sporty = m.body === 'Coupe' || m.body === 'Cabrio' || SPORT_NAME.test(m.name) || NO_LPG.has(m.brand);
  if (fuels.has('benzin') && !sporty) fuels.add('lpg');
  return fuels;
}

function finishModel(m, latestYear) {
  const years = [...m.years].sort();
  const first = years[0];
  const last = years[years.length - 1];
  const fuels = modelFuels(m, last);
  const newModel = m.only?.includes('e') || (first >= FIRST_RELIABLE_YEAR && !REUSED_NAMES.has(m.name));
  return {
    name: m.name,
    fuels: FUEL_ORDER.filter((f) => fuels.has(f)),
    bodies: [...new Set([m.body, ...m.bodies].filter(Boolean))],
    // 0: sınır yok. TSB'de görünmemek kesin bilgi olmadığından yıllar yalnızca açık durumlarda sınırlanır.
    from: newModel && first > LIST_FIRST_YEAR ? first : 0,
    // Birkaç yıl görünüp kaybolan modeller tek tük ithal araçlardır; satış aralıkları buradan okunamaz
    to: latestYear - last >= DISCONTINUED_AFTER && last - first >= MIN_LISTED_YEARS ? last : 0,
  };
}

function buildCars(rows, latestYear) {
  const brands = {};
  const unmatched = {};
  const specs = CARS.map(([name, tsb, models]) => ({ name, tsb, models: parseCars(models) }));
  for (const row of rows) {
    if (row.years.length === 0) continue;
    const text = row.name.replace(/^(MERCEDES-?MAYBACH|MAYBACH|MERCEDES-?AMG|MERCEDES|LEXUS|CADILLAC|POLESTAR|ORA|SERES|JAECOO) ?/, '');
    const tight = compact(text);
    let found = false;
    for (const spec of specs) {
      if (!spec.tsb.includes(row.brand)) continue;
      for (const entry of spec.models) {
        const match = (entry.spaced ? text : tight).match(entry.re);
        if (!match) continue;
        const name = entry.name.replace('$1', match[1] ?? '');
        addType((brands[spec.name] ??= {}), name, { ...entry, name, brand: spec.name }, row, text);
        found = true;
        break;
      }
      if (found) break;
    }
    const known = specs.some((s) => s.tsb.includes(row.brand));
    if (!found && known) (unmatched[row.brand] ??= []).push(row.name);
  }

  const output = Object.entries(brands).map(([brand, models]) => ({
    brand,
    models: Object.values(models)
      .map((m) => finishModel(m, latestYear)),
  }));
  for (const [brand, list] of Object.entries(OLD_MODELS)) {
    const target = output.find((b) => b.brand === brand) ?? output[output.push({ brand, models: [] }) - 1];
    for (const item of list) {
      const [name, body, fuels] = item.split(',');
      if (target.models.some((m) => m.name === name)) continue;
      target.models.push({ name, fuels: fuels.split('').map((c) => FUEL_LETTERS[c]), bodies: [body], from: 0, to: LIST_FIRST_YEAR - 1 });
    }
  }
  return { output: sorted(output), unmatched };
}

// ---- Motosikletler ---------------------------------------------------------------------------------
// TSB'de motosikletler tek başlık altındadır; marka tip adının başında yazar.

const MOTO_BRANDS = {
  APACHI: 'Apachi', APRILIA: 'Aprilia', APRILA: 'Aprilia', ARORA: 'Arora', ASKOLL: 'Askoll', ASYA: 'Asya',
  BAJAJ: 'Bajaj', BAJAJA: 'Bajaj', BENDA: 'Benda', BENELLI: 'Benelli', BETA: 'Beta', BMW: 'BMW', BRIXTON: 'Brixton',
  BUMOTO: 'Bumoto', CFMOTO: 'CFMoto', DAELIM: 'Daelim', DERBI: 'Derbi', DUCATI: 'Ducati', ENERGICA: 'Energica',
  FALCON: 'Falcon', FANTIC: 'Fantic', GASGAS: 'GasGas', GILERA: 'Gilera', HAOJUE: 'Haojue',
  'HARLEY DAVIDSON': 'Harley-Davidson', 'HARLEY-DAVIDSON': 'Harley-Davidson', HARLEYDAVIDSON: 'Harley-Davidson',
  HERO: 'Hero', HONDA: 'Honda', HORWIN: 'Horwin', HUSQVARNA: 'Husqvarna', HUSQAVARNA: 'Husqvarna', HYOSUNG: 'Hyosung',
  INDIAN: 'Indian', ITALJET: 'Italjet', JAWA: 'Jawa', KANUNI: 'Kanuni', KAWASAKI: 'Kawasaki', KEEWAY: 'Keeway', KOVE: 'Kove',
  KRAL: 'Kral', KTM: 'KTM', KUBA: 'Kuba', KYMCO: 'Kymco', LAMBRETTA: 'Lambretta', LIFAN: 'Lifan', MALAGUTI: 'Malaguti',
  MONDIAL: 'Mondial', 'MOTO GUZZI': 'Moto Guzzi', MOTOGUZZI: 'Moto Guzzi', 'MOTO MORINI': 'Moto Morini', MOTOLUX: 'Motolux',
  MOTORAN: 'Motoran', MUTT: 'Mutt', 'MV AGUSTA': 'MV Agusta', MVAGUSTO: 'MV Agusta', NIU: 'Niu', PEUGEOT: 'Peugeot', PIAGGIO: 'Piaggio',
  'QJ MOTOR': 'QJMotor', QJ: 'QJMotor', 'REGAL RAPTOR': 'Regal Raptor', REVOLT: 'Revolt', RIEJU: 'Rieju', RKS: 'RKS', RMG: 'RMG',
  'ROYAL ENFIELD': 'Royal Enfield', SALCANO: 'Salcano', SHERCO: 'Sherco', SILENCE: 'Silence', STMAX: 'STMax', SUZUKI: 'Suzuki',
  SYM: 'SYM', TGB: 'TGB', TRIUMPH: 'Triumph', TRUIMPH: 'Triumph', TVS: 'TVS', UM: 'UM', URAL: 'Ural', VESPA: 'Vespa', VMOTO: 'Vmoto',
  VOGE: 'Voge', VOLTA: 'Volta', YAMAHA: 'Yamaha', YUKI: 'Yuki', ZERO: 'Zero', ZONTES: 'Zontes',
};

const MOTO_ELECTRIC_BRANDS = new Set(['Askoll', 'Energica', 'Horwin', 'Niu', 'Silence', 'Vmoto', 'Zero']);
const MOTO_ELECTRIC = /^VOLTA (?!DEMON)|LEKTR|LEKTIK|ELKTRIK|ELECTRIC|ELETTRICA|E-SCOOTER|LITHIUM|\bE-MON\b|\bEV\d?\b|\d+EV\b|\bCE 0?[24]\b|\d ?KWA?\b/;
const NOT_MOTORCYCLE = /\bATV\b|\bUTV\b|QUAD|\bSXS\b|\bSSV\b|\bGOLF\b|SNOW|\b4X[24]\b|\bYFM|\bYXZ|GRIZZLY|KODIAK|WOLVERINE|VIKING|RHINO|BRUTE FORCE|TERYX|\bMULE\b|\bKVF|\bKFX|\bTRX|PIONEER|FOURTRAX|KINGQUAD|\bLT-[AFRZ]|\bL[567]E\b|QCAR|DORT TEKER|TEKERLEKLI|\bPRO DXT?\b|PIKAP|PICK ?UP|KASALI|KABINLI|\bUXV\b|\bMXU\b/;
const MOTO_NOISE = /\b(ABS|CBS|TCS|EFI|E[345]\+?|EURO ?\d|E?LEKTRIKLI|ELEKTIKLI|EELKTRIKLI|ELEKTRIK|ELECTRIC|MOTOSIKLET|MOTORSIKLET|E-SCOOTER|SCOOTER|\d+TH|ANNIVERSARY|ANNIERSARY|ANNIVARSARIO|MOTO GUSTO)\b|\([^)]*\)|\b\d{2}\.\s?(YIL|YEAR)\b|\b\d{2}\.(?=\s|$)/g;
const MOTO_TYPOS = [
  [/X-MAX/g, 'XMAX'], [/T-MAX/g, 'TMAX'], [/V-STORM/g, 'V-STROM'], [/DEIVERSION/g, 'DIVERSION'], [/BEVERLEY|BEVELY/g, 'BEVERLY'],
  [/CHEFTAIN|CHIEFTAN/g, 'CHIEFTAIN'], [/DARK ?HOUSE/g, 'DARK HORSE'], [/DIJANGO/g, 'DJANGO'], [/HARITAGE/g, 'HERITAGE'],
  [/NQIGTS SCOTEER/g, 'NQI GTS'], [/PRIMIVERA/g, 'PRIMAVERA'], [/NIGHSTER/g, 'NIGHTSTER'], [/STREETTRIPLE/g, 'STREET TRIPLE'],
  [/CROOS/g, 'CROSS'], [/EXPLOER/g, 'EXPLORER'], [/SCRAMLER/g, 'SCRAMBLER'], [/MULTISTADA/g, 'MULTISTRADA'], [/DORSUDURO/g, 'DORSODURO'],
  [/METROPLOLIS/g, 'METROPOLIS'], [/SYMPONY/g, 'SYMPHONY'], [/CAPUCCINO|CAPPUCINO/g, 'CAPPUCCINO'], [/AFRICATWINADV\w*/g, 'AFRICA TWIN ADVENTURE SPORTS'],
  [/ADVENTURESPORTS/g, 'ADVENTURE SPORTS'], [/LAFRICATWIN/g, 'L AFRICA TWIN'], [/AFRICATWIN/g, 'AFRICA TWIN'], [/SPECIALEDITION/g, 'SPECIAL EDITION'],
  [/MOTORCYCLES /g, ''], [/60TH/g, ''], [/\bCITA\b/g, 'ÇITA'], [/TENERE/g, 'TÉNÉRÉ'],
];
const HARLEY_CODE = /^(FL|FX|VRSC|XL|XG)[A-Z]{2,}$/;
const TITLE_WORDS = new Set(['ACE', 'ADA', 'AMY', 'BIG', 'BOY', 'CAT', 'CUB', 'CUP', 'ECO', 'EVO', 'GO', 'JET', 'JOY', 'LUX', 'MAX', 'NEO', 'NEW', 'OFF', 'ON', 'ONE', 'PEP', 'PRO', 'RED', 'RIM', 'SKY', 'SUN', 'VAN']);
const KEEP_UPPER = new Set(['NMAX', 'XMAX', 'TMAX', 'VMAX', 'XSR', 'MT', 'YZF', 'FZ', 'CBR', 'CRF', 'GSX', 'ADV', 'PCX', 'KLX', 'KLR', 'RSV', 'DRZ']);

const MOTO_BODIES = [
  ['Scooter', /SCOOTER|\b[NXT]MAX|\bPCX\b|FORZA|\bADV\b|X-ADV|BURGMAN|ADDRESS|\bDIO\b|ACTIVA|LIBERTY|MEDLEY|BEVERLY|PRIMAVERA|SPRINT|\bGTS\b|\bGTV\b|AGILITY|DOWNTOWN|\bAK 550|XCITING|JET 14|JOYMAX|MAXSYM|SYMPHONY|CYGNUS|NTORQ|JUPITER|\bC 400|\bC 650|CE 0/],
  ['Adventure', /ADVENTURE|TENERE|V-?STROM|\bGS\b|TRANSALP|AFRICA TWIN|MULTISTRADA|VERSYS|TIGER|HIMALAYAN|NC ?750|DESERT ?X|\d{3}MT\b/],
  ['Sport', /NINJA|\bCBR|YZF|GSX-?R|PANIGALE|\bRC ?\d|\bSR\b|\bRS ?\d{3}/],
  ['Naked', /\bMT-?\d|DUKE|\bZ ?\d{3}|\bCB ?\d{3}|MONSTER|STREET TRIPLE|SPEED TRIPLE|\bNK\b|HORNET|GSX-?S|PULSAR/],
  ['Cruiser', /CRUISER|INTRUDER|REBEL|SPORTSTER|NIGHTSTER|METEOR|VULCAN|BOBBER|FAT BOY|BREAKOUT|ROAD KING|STREET GLIDE|SOFTAIL/],
  ['Klasik', /BONNEVILLE|CLASSIC|SCRAMBLER|\bW ?800|\bXSR|LEONCINO|\bR NINE T\b/],
];

function titleCase(word, keep) {
  return word
    .split(' ')
    .map((w) => {
      if (TITLE_WORDS.has(w)) return w[0] + w.slice(1).toLowerCase();
      if (/\d/.test(w) || w.length <= 3 || KEEP_UPPER.has(w) || keep?.test(w)) return w;
      return w
        .split('-')
        .map((p) => (p.length <= 2 || KEEP_UPPER.has(p) ? p : p[0] + p.slice(1).toLowerCase()))
        .join('-');
    })
    .join(' ');
}

function motoBrandOf(name) {
  const clean = name.replace(/\\/g, ' ').replace(/\s+/g, ' ');
  const words = clean.split(' ');
  for (const len of [2, 1]) {
    const head = words.slice(0, len).join(' ');
    if (!MOTO_BRANDS[head]) continue;
    const rest = words.slice(len).join(' ');
    // "YUKI VOGE 300 RALLY" gibi ithalatçı adıyla yazılan tiplerde asıl marka ikinci sıradadır
    return (rest.includes(' ') && motoBrandOf(rest)) || { brand: MOTO_BRANDS[head], rest };
  }
  return undefined;
}

function buildMotorcycles(rows) {
  const brands = {};
  for (const row of rows) {
    if (row.brand !== 'MOTORSIKLET' || row.years.length === 0 || NOT_MOTORCYCLE.test(row.name)) continue;
    const hit = motoBrandOf(row.name);
    if (!hit || !hit.rest) continue;
    const cleaned = MOTO_TYPOS.reduce((text, [typo, fix]) => text.replace(typo, fix), hit.rest).replace(MOTO_NOISE, ' ').replace(/\s+/g, ' ').trim();
    const name = titleCase(cleaned, hit.brand === 'Harley-Davidson' ? HARLEY_CODE : undefined);
    if (!name) continue;
    // "Z650" ve "Z 650" gibi aynı modelin yazımları tek satırda toplanır
    const m = ((brands[hit.brand] ??= {})[compact(name).toLowerCase()] ??= { name, fuels: new Set(), bodies: new Set() });
    if (name.length > m.name.length) m.name = name;
    m.fuels.add(MOTO_ELECTRIC_BRANDS.has(hit.brand) || MOTO_ELECTRIC.test(row.name) ? 'elektrik' : 'benzin');
    const body = MOTO_BODIES.find(([, re]) => re.test(hit.rest))?.[0];
    if (body) m.bodies.add(body);
  }
  return sorted(
    Object.entries(brands).map(([brand, models]) => ({
      brand,
      // Motosiklet tipleri listede seyrek görünür; yıl aralıkları güvenilir olmadığından sınırlanmaz
      models: Object.values(models).map((m) => ({ name: m.name, fuels: FUEL_ORDER.filter((f) => m.fuels.has(f)), bodies: [...m.bodies], from: 0, to: 0 })),
    })),
  );
}

function sorted(brands) {
  return brands
    .map((b) => ({ ...b, models: b.models.sort((x, y) => x.name.localeCompare(y.name, 'tr', { numeric: true })) }))
    .sort((x, y) => x.brand.localeCompare(y.brand, 'tr'));
}

// ---- Çalıştırma --------------------------------------------------------------------------------------

function main() {
  const [file, month] = process.argv.slice(2);
  if (!file || !month) {
    console.error('Kullanım: node scripts/build-catalog.js <tsb-listesi.xlsx> "Ekim 2026"');
    process.exit(1);
  }
  const rows = readRows(file);
  const latestYear = Math.max(...rows.flatMap((r) => r.years));
  const { output: otomobil, unmatched } = buildCars(rows, latestYear);
  const motosiklet = buildMotorcycles(rows);
  fs.writeFileSync(OUTPUT, `${JSON.stringify({ source: `TSB Kasko Değer Listesi, ${month}`, otomobil, motosiklet })}\n`);

  const count = (list) => list.reduce((s, b) => s + b.models.length, 0);
  console.log(`Otomobil: ${otomobil.length} marka, ${count(otomobil)} model`);
  console.log(`Motosiklet: ${motosiklet.length} marka, ${count(motosiklet)} model`);
  console.log(`Eşleşmeyen otomobil tipi: ${Object.values(unmatched).flat().length}`);
  console.log(`Elektriği reddedilen modeller: ${[...new Set(rejectedEv)].join(', ') || 'yok'}`);
  if (process.env.REPORT) fs.writeFileSync(process.env.REPORT, JSON.stringify(unmatched, null, 1));
}

main();
