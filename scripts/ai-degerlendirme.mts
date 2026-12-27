// Yapay zekâ modüllerinin doğruluk testi. Çalıştırmak için: npm run ai:test
// Test cümleleri eğitim verisinde (src/lib/ai/faults.ts) bulunmayan, farklı ifadelerle yazılmış belirtilerdir.

import { diagnose } from '../src/lib/ai/diagnose.ts';
import { FAULTS } from '../src/lib/ai/faults.ts';
import { linearRegression, robustZScores } from '../src/lib/ai/stats.ts';
import type { AppData } from '../src/lib/types.ts';
import { BLIND_TEST_3, BLIND_TEST_4, BLIND_TEST_5, BLIND_UNRELATED_3, BLIND_UNRELATED_4, BLIND_UNRELATED_5 } from './kor-test-3-5.mts';
import { BLIND_TEST, BLIND_TEST_2, BLIND_UNRELATED, BLIND_UNRELATED_2, HARD_TEST, REAL_TEST } from './zor-test.mts';

// Araç bağlamı olmadan (yalnızca metin modeli) değerlendirilir
const DEFAULT_DATA: AppData = {
  version: 1,
  vehicles: [],
  docs: [],
  maintenance: [],
  fuel: [],
  parking: [],
  settings: { userName: '', notifyDaysBefore: [30, 7, 3, 1], fuelProvince: 934, fuelPrices: {} },
};

const TEST: [string, string][] = [
  ['durmak için frene sert basmam gerekiyor', 'fren'],
  ['fren yaparken arkadan ses', 'fren'],
  ['fren yaptığımda gıcırdıyor', 'fren'],
  ['frenler zayıf', 'fren'],
  ['ABS ışığı yanıyor', 'fren'],
  ['göstergede abs yazısı çıktı', 'fren'],
  ['hararet ışığı yandı', 'sogutma'],
  ['yağ ışığı yandı', 'yag'],
  ['sabahları marş zor alıyor', 'aku'],
  ['akü lambası yanıyor', 'aku'],
  ['sabah araba çalışmadı', 'aku'],
  ['kışın zor çalışıyor', 'aku'],
  ['motor yağı azalmış', 'yag'],
  ['yağ sızıntısı fark ettim', 'yag'],
  ['yağ uyarısı geldi', 'yag'],
  ['mavi duman atıyor', 'yag'],
  ['göstergede sıcaklık arttı', 'sogutma'],
  ['radyatör su kaybediyor', 'sogutma'],
  ['antifriz azalıyor', 'sogutma'],
  ['buhar çıktı motordan', 'sogutma'],
  ['lastikler eşit aşınmıyor', 'lastik'],
  ['hız artınca titreşim', 'lastik'],
  ['lastik basıncı düşük', 'lastik'],
  ['otobanda titreme var', 'lastik'],
  ['bozuk yolda takırtı', 'suspansiyon'],
  ['amortisörler yumuşadı', 'suspansiyon'],
  ['tümsekte vuruntu', 'suspansiyon'],
  ['virajda çok yatıyor', 'suspansiyon'],
  ['motor düzgün çalışmıyor tekleme', 'atesleme'],
  ['buji değişimi gerekebilir', 'atesleme'],
  ['arıza lambası yandı', 'atesleme'],
  ['rölantide sarsıntı', 'atesleme'],
  ['vites sert geçiyor', 'sanziman'],
  ['debriyaj balatası koku', 'sanziman'],
  ['vites geçirmek zor', 'sanziman'],
  ['otomatik şanzıman vuruntu yapıyor', 'sanziman'],
  ['klima az soğutuyor', 'klima'],
  ['havalandırma koku yapıyor', 'klima'],
  ['klimadan pis koku', 'klima'],
  ['camlar buğu yapıyor', 'klima'],
  ['egzoz delinmiş', 'egzoz'],
  ['partikül filtresi tıkandı', 'egzoz'],
  ['siyah duman atıyor', 'egzoz'],
  ['egzoz ses yapıyor', 'egzoz'],
  ['farlar çalışmıyor', 'elektrik'],
  ['kilit sistemi bozuldu', 'elektrik'],
  ['sol far yanmıyor', 'elektrik'],
  ['silecek çalışmıyor', 'elektrik'],
  ['yakıt çok gidiyor', 'yakit'],
  ['araç içinde benzin kokusu', 'yakit'],
  ['tüketim arttı', 'yakit'],
  ['yakıt sızıntısı var', 'yakit'],
  ['direksiyon çevirmek zorlaştı', 'direksiyon'],
  ['direksiyondan tıkırtı', 'direksiyon'],
  ['direksiyon ağır', 'direksiyon'],
  ['direksiyonda boşluk var', 'direksiyon'],
  ['kaputun altından ötme', 'kayis'],
  ['triger kayışı değişmeli mi', 'kayis'],
  ['kayış ötüyor', 'kayis'],
  ['cıyaklama yapıyor', 'kayis'],
];

/** Araçla ilgisiz girişler: model bunlarda tahmin göstermemeli */
const UNRELATED = ['bugün hava çok güzel', 'nasılsın', 'yarın toplantım var', 'pizza sipariş ettim', 'asdfgh', 'futbol maçı izledim'];

// Elektrikli araca özgü sınıf araç bilgisi olmadan gösterilmez; bu genel ölçüme katılmaz (testleri src/lib/__tests__/ai.test.ts)
const labels = FAULTS.filter((f) => !f.electricOnly).map((f) => f.id);
const confusion = new Map<string, Map<string, number>>(labels.map((l) => [l, new Map()]));
let top1 = 0;
let top3 = 0;
const wrong: string[] = [];
for (const [text, expected] of TEST) {
  const { results } = diagnose(text, DEFAULT_DATA);
  const got = results[0]?.fault.id ?? '—';
  confusion.get(expected)!.set(got, (confusion.get(expected)!.get(got) ?? 0) + 1);
  if (got === expected) top1++;
  else wrong.push(`  "${text}" → ${got} (beklenen: ${expected})`);
  if (results.some((r) => r.fault.id === expected)) top3++;
}

const pct = (a: number, b: number) => `${((a / b) * 100).toFixed(1)}%`;
console.log('ARIZA ASİSTANI (Naive Bayes, %d sınıf, %d eğitim cümlesi)', FAULTS.length, FAULTS.reduce((s, f) => s + f.examples.length, 0));
console.log(`  İlk tahmin doğruluğu : ${top1}/${TEST.length} = ${pct(top1, TEST.length)}`);
console.log(`  İlk 3 içinde doğru   : ${top3}/${TEST.length} = ${pct(top3, TEST.length)}`);

// Sınıf bazında kesinlik (precision) ve duyarlılık (recall)
let f1Sum = 0;
for (const l of labels) {
  const tp = confusion.get(l)!.get(l) ?? 0;
  const fn = [...confusion.get(l)!.values()].reduce((a, b) => a + b, 0) - tp;
  const fp = labels.filter((o) => o !== l).reduce((s, o) => s + (confusion.get(o)!.get(l) ?? 0), 0);
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  f1Sum += precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
}
console.log(`  Makro F1 skoru       : ${(f1Sum / labels.length).toFixed(3)}`);
if (wrong.length) console.log('  Yanlış tahminler:\n' + wrong.join('\n'));

// Zor test setleri: farklı kelimelerle yazılmış gerçekçi belirtiler (uygulamada "anlaşılmadı" dönenler de yanlış sayılır)
for (const [name, SET] of [["ZOR TEST SETİ", HARD_TEST], ["GERÇEKÇİ TEST (yazım hatalı, Türkçe karaktersiz)", REAL_TEST], ["KÖR TEST 1 (hataları sonradan düzeltildi)", BLIND_TEST], ["KÖR TEST 2 (önceki modelle ilk ölçüm %96; hataları sonra düzeltildi)", BLIND_TEST_2], ["GELİŞTİRME SETİ 3 (hatalarına bakıldı)", BLIND_TEST_3], ["GELİŞTİRME SETİ 4 (hatalarına bakıldı)", BLIND_TEST_4], ["KÖR TEST 5 (model dondurulduktan sonra yazıldı)", BLIND_TEST_5]] as const) {
  let ok = 0, ok3 = 0, notUnderstood = 0;
  const miss: string[] = [];
  for (const [text, expected] of SET) {
    const d = diagnose(text, DEFAULT_DATA);
    const got = d.understood ? d.results[0]?.fault.id ?? "—" : "anlaşılmadı";
    if (!d.understood) notUnderstood++;
    if (got === expected) ok++;
    else miss.push(`  "${text}" → ${got} (beklenen: ${expected})`);
    if (d.understood && d.results.some((r) => r.fault.id === expected)) ok3++;
  }
  console.log(`\n  ${name} (${SET.length} cümle)`);
  console.log(`  İlk tahmin doğru     : ${ok}/${SET.length} = ${pct(ok, SET.length)}`);
  console.log(`  İlk 3 içinde doğru   : ${ok3}/${SET.length} = ${pct(ok3, SET.length)}`);
  console.log(`  "Anlaşılmadı" denen  : ${notUnderstood}`);
  if (miss.length) console.log(miss.join("\n"));
}

const ALL_UNRELATED = [...UNRELATED, ...BLIND_UNRELATED];
const rejected2 = BLIND_UNRELATED_2.filter((t) => !diagnose(t, DEFAULT_DATA).understood).length;
const rejected = ALL_UNRELATED.filter((t) => !diagnose(t, DEFAULT_DATA).understood).length;
console.log(`  İlgisiz girişleri reddetme: ${rejected}/${ALL_UNRELATED.length} (kör ilgisiz set: ${rejected2}/${BLIND_UNRELATED_2.length})`);
for (const [name, set] of [['set 3', BLIND_UNRELATED_3], ['set 4', BLIND_UNRELATED_4], ['kör set 5', BLIND_UNRELATED_5]] as const)
  console.log(`  İlgisiz ${name}: ${set.filter((t) => !diagnose(t, DEFAULT_DATA).understood).length}/${set.length}`);

// Kullanım modeli: bilinen eğimli yapay veride regresyon doğru eğimi bulmalı
const days = [0, 13, 26, 40, 52, 66, 79, 91];
const kms = days.map((d) => 50000 + d * 42 + (d % 3) * 25);
const lr = linearRegression(days, kms)!;
console.log(`\nKULLANIM MODELİ (doğrusal regresyon)\n  Gerçek: 42 km/gün → Bulunan: ${lr.slope.toFixed(2)} km/gün, R² = ${lr.r2.toFixed(4)}`);

// Anomali tespiti: tek hatalı kayıt yakalanmalı
const per100 = [6.4, 6.8, 6.2, 6.6, 17.9, 6.5, 6.3];
const z = robustZScores(per100);
console.log(`\nANOMALİ TESPİTİ (sağlam z-skoru, eşik 3,5)\n  Değerler: ${per100.join(', ')}\n  Aykırı bulunan: ${per100.filter((_, i) => Math.abs(z[i]) > 3.5).join(', ')}`);
