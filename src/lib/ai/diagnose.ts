// Arıza asistanı: kullanıcının yazdığı belirtiyi Naive Bayes modeliyle sınıflandırır ve sonucu
// aracın kendi verileriyle (geciken bakım, mevsim, yaş, yakıt tipi) bağlama göre ağırlıklandırır.

import { analyze, maintenanceDue } from '../analytics';
import { kindOf } from '../knowledge';
import type { AppData, MaintenanceCategory, Vehicle } from '../types';
import { faultById, FAULTS, NOT_IN_EV, NOT_IN_MOTORCYCLE, type FaultClass } from './faults';
import { definitiveHits, clarify, lexiconHits, missingPart } from './lexicon';
import { autocorrect, coverage, evidence, predict, specificity, trainNaiveBayes, type NBModel } from './naiveBayes';

/** Araçla ilgisi olmayan cümleler: model bunlara benzeyen girişleri bir arızaya zorla bağlamaz (ret sınıfı). */
const OUT_OF_DOMAIN = '_';
const OUT_OF_DOMAIN_EXAMPLES = [
  'merhaba nasılsın',
  'iyi günler',
  'teşekkür ederim',
  'yarın işe gideceğim',
  'akşam yemeğinde ne yesek',
  'hafta sonu tatile çıkıyoruz',
  'güneşli bir gün olacak',
  'hava durumu nasıl olacak',
  'bugün hava güzel güneşli',
  'hava soğudu kar yağacak',
  'dışarıda yağmur yağıyor',
  'film izlemek istiyorum',
  'okula geç kaldım',
  'bu şarkıyı çok seviyorum',
  'kahve içelim mi',
  'maç kaç kaç bitti',
  'annemi aradım',
  'test deneme',
  'selam ne haber',
  'kitap okuyorum',
  'alışverişe gitmem lazım',
  'yarın sınavım var',
  'telefonumun şarjı azaldı',
  'bilgisayarım çok yavaş',
  'kulaklığım bozuldu',
  'internet çekmiyor',
  'en yakın hastane nerede',
  'trafik nasıl bugün',
  'hangi arabayı almalıyım',
  'en güzel araba hangisi',
  'bana bir fıkra anlat',
  'saat kaç oldu',
  'doğum günü hediyesi alacağım',
  'fatura ödedim',
  'yeni ayakkabı aldım',
  'dersten kaldım',
  'ders çalışıyorum',
  'yemek sipariş ettik',
  'misafir gelecek',
  'altın fiyatı ne kadar',
  'benzin fiyatları ne kadar',
  'köpeğimi gezdirdim',
  'tuttuğum takım kazandı',
];

let cached: NBModel | undefined;

/** Model ilk kullanımda eğitilir ve bellekte tutulur (eğitim birkaç milisaniye sürer). */
export function faultModel(): NBModel {
  cached ??= trainNaiveBayes([
    ...FAULTS.flatMap((f) => f.examples.map((text) => ({ text, label: f.id }))),
    ...OUT_OF_DOMAIN_EXAMPLES.map((text) => ({ text, label: OUT_OF_DOMAIN })),
  ]);
  return cached;
}

export type DiagnosisResult = {
  fault: FaultClass;
  probability: number;
  /** Bu sonucun olasılığını artıran araç bilgileri */
  reasons: string[];
};

export type Diagnosis = {
  understood: boolean;
  /** Belirti, bu araçta bulunmayan bir sistemi anlatıyorsa o sistem (ör. elektrikli araçta egzoz) */
  notInVehicle?: FaultClass;
  /** Belirtide geçen ama bu araç türünde bulunmayan parça (ör. motosiklette "Kapı") */
  missingPart?: string;
  results: DiagnosisResult[];
};

const DUE_TO_FAULT: Partial<Record<MaintenanceCategory, string>> = {
  fren: 'fren',
  aku: 'aku',
  yag: 'yag',
  lastik: 'lastik',
  triger: 'kayis',
  zincir: 'sanziman',
};

/** Aracın durumuna göre her arıza sınıfının önsel olasılık çarpanı ve gerekçesi. */
function contextPriors(data: AppData, vehicle: Vehicle) {
  const weight: Record<string, number> = {};
  const reasons: Record<string, string[]> = {};
  const boost = (id: string, w: number, reason?: string) => {
    weight[id] = (weight[id] ?? 1) * w;
    if (reason) (reasons[id] ??= []).push(reason);
  };

  const impossible = new Set<string>();
  if (vehicle.fuelType === 'elektrik') for (const id of NOT_IN_EV) impossible.add(id);
  // Motosiklette klima ve triger/V kayışı yoktur (scooterın varyatör kayışı aktarma sınıfındadır)
  if (vehicle.kind === 'motosiklet') for (const id of NOT_IN_MOTORCYCLE) impossible.add(id);
  if (vehicle.fuelType !== 'elektrik') for (const f of FAULTS) if (f.electricOnly) impossible.add(f.id);

  for (const d of maintenanceDue(data, vehicle)) {
    const id = DUE_TO_FAULT[d.category];
    if (!id || d.status === 'iyi') continue;
    boost(id, 1.5, `${d.title} ${d.status === 'gecti' ? 'zamanı geçmiş' : 'zamanı yaklaşıyor'}`);
  }

  const month = new Date().getMonth();
  if (month === 11 || month <= 1) boost('aku', 1.3, 'Kış aylarında akü sorunları artar');
  if (month >= 5 && month <= 7) {
    boost('sogutma', 1.3, 'Yaz sıcağında hararet riski artar');
    boost('klima', 1.2, 'Yaz aylarında klima yoğun kullanılır');
  }

  const age = new Date().getFullYear() - vehicle.year;
  const hasBattery = data.maintenance.some((r) => r.vehicleId === vehicle.id && r.category === 'aku');
  if (age >= 4 && !hasBattery) boost('aku', 1.2, `Araç ${age} yaşında ve akü değişimi kaydı yok`);

  const summary = analyze(data, vehicle);
  if (summary.avgPer100 && summary.lastPer100 && summary.lastPer100 > summary.avgPer100 * 1.15)
    boost('yakit', 1.3, 'Son yakıt alımında tüketimin ortalamanın üzerinde çıktı');

  return { weight, reasons, impossible };
}

/** Sonuçta o aracın türüne ve yakıtına uygun ad ve öneri kullanılır. */
function forVehicle(fault: FaultClass, vehicle?: Vehicle): FaultClass {
  const own = vehicle?.fuelType === 'elektrik' ? ((vehicle.kind === 'motosiklet' && fault.electricMotorcycle) || fault.electric) : undefined;
  const byKind = vehicle?.kind === 'motosiklet' ? fault.motorcycle : vehicle ? fault.car : undefined;
  return { ...fault, ...byKind, ...own };
}

/** Sözlükte adı geçen parçanın sınıfına uygulanan önsel çarpan (parça adı, genel ifadeden güçlü ipucudur). */
const LEXICON_BOOST = 12;
/** Tek başına arızayı belirleyen belirtilerin önsel çarpanı */
const DEFINITIVE_BOOST = 1000;

/** Belirti metnini analiz eder; en olası 3 nedeni döndürür. */
export function diagnose(rawText: string, data: AppData, vehicle?: Vehicle): Diagnosis {
  // Motosiklette kapı, otomobilde gidon gibi araçta olmayan bir parça soruluyorsa tahmin yürütülmez
  const part = vehicle && missingPart(rawText, kindOf(vehicle), vehicle.fuelType);
  if (part) return { understood: false, missingPart: part, results: [] };

  const model = faultModel();
  // Yazım hataları önce düzeltilir; sözlük hem ham hem düzeltilmiş metinde aranır
  const text = autocorrect(model, clarify(rawText));
  const ctx = vehicle
    ? contextPriors(data, vehicle)
    : { weight: {}, reasons: {} as Record<string, string[]>, impossible: new Set(FAULTS.filter((f) => f.electricOnly).map((f) => f.id)) };
  const hits = [...new Set([...lexiconHits(rawText), ...lexiconHits(text)])];
  const weight: Record<string, number> = { ...ctx.weight };
  for (const id of hits) weight[id] = (weight[id] ?? 1) * LEXICON_BOOST;
  const definitive = definitiveHits(rawText, vehicle && kindOf(vehicle), vehicle?.fuelType);
  // Elektrikli motosiklette şanzıman yoktur ama aktarma zinciri ya da kayışı vardır
  if (vehicle?.kind === 'motosiklet' && definitive.includes('sanziman')) ctx.impossible.delete('sanziman');
  for (const id of definitive) {
    weight[id] = (weight[id] ?? 1) * DEFINITIVE_BOOST;
    if (!hits.includes(id)) hits.push(id);
  }

  let preds = predict(model, text, weight);
  // Araçta bulunmayan sistemlerin arızaları gösterilmez (elektrikli araçta yağ/egzoz, motosiklette klima).
  // En olası sistem bu araçta yoksa zorla başka bir arıza gösterilmez, durum açıkça söylenir
  const first = preds[0];
  const missing = first && ctx.impossible.has(first.label) && (hits.includes(first.label) || first.probability >= 0.6) ? faultById(first.label) : undefined;
  if (vehicle && missing && !missing.electricOnly) return { understood: false, notInVehicle: missing, results: [] };
  if (ctx.impossible.size) {
    preds = preds.filter((p) => !ctx.impossible.has(p.label));
    const sum = preds.reduce((a, p) => a + p.probability, 0);
    if (sum > 0) preds = preds.map((p) => ({ ...p, probability: p.probability / sum }));
  }
  // Model metindeki hiçbir sözcüğü tanımıyor ama parça adı geçiyorsa ("helezon kırık") sözlüğe göre sırala
  if (preds.length === 0 && hits.length > 0) {
    const total = hits.reduce((a, id) => a + (weight[id] ?? 1), 0);
    preds = hits.map((id) => ({ label: id, probability: (weight[id] ?? 1) / total })).sort((a, b) => b.probability - a.probability);
  }
  const results = preds
    .filter((p) => p.label !== OUT_OF_DOMAIN)
    .slice(0, 3)
    .map((p) => ({ fault: forVehicle(faultById(p.label)!, vehicle), probability: p.probability, reasons: ctx.reasons[p.label] ?? [] }));
  // Tahmin gösterilmez: metin araçla ilgisizse, sözcüklerin çoğu tanınmıyorsa ya da yalnızca
  // "ses geliyor" gibi her arızada geçen genel ifadeler varsa (kullanıcıdan ayrıntı istenir).
  // Belirtide bir parça adı geçiyor ve en olası sonuç o parçanın sistemiyse tahmin her zaman gösterilir.
  const top = preds[0]?.label;
  // Parça adı yoksa: gerçek araç sözcükleri, "telefon", "bugün" gibi araç dışı sözcüklerden fazla olmalı
  const ev = evidence(model, text, OUT_OF_DOMAIN);
  const understood =
    preds.length > 0 &&
    top !== OUT_OF_DOMAIN &&
    (hits.includes(top) ||
      (ev.car > ev.out &&
        results[0].probability >= 0.15 && coverage(model, text) >= 0.3 && specificity(model, text) >= 0.5));
  return { understood, results };
}
