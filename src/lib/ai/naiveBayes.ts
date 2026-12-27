// Türkçe metin için çok terimli (multinomial) Naive Bayes sınıflandırıcı.
// Model, uygulamanın içindeki örnek cümlelerle cihazda eğitilir; internet veya API anahtarı gerekmez.

const STOPWORDS = new Set([
  've', 'ile', 'ama', 'fakat', 'bir', 'bu', 'su', 'o', 'da', 'de', 'ki', 'mi', 'mu', 'cok', 'daha', 'en',
  'gibi', 'icin', 'var', 'yok', 'oldu', 'olur', 'oluyor', 'ben', 'benim', 'arac', 'araci', 'aracim',
  'aracimda', 'aracin', 'araba', 'arabam', 'arabada', 'arabamda', 'bazen', 'sanki', 'biraz', 'hep', 'son',
  'zaman', 'zamanlarda', 'gun', 'gunler', 'gunlerde', 'artik', 'ne', 'nasil', 'neden', 'acaba', 'bana',
  'galiba', 'sanirim', 'bence', 'hala', 'yine', 'tekrar', 'birden', 'aniden', 'surekli', 'lazim', 'gerekiyor',
  'bozuldu', 'sorun', 'sorunu', 'problem', 'problemi',
  // "arızası", "olabilir" gibi sözcükler her sistemde geçer; asıl ipucu yanındaki parça adıdır (termostat arızası)
  'ariza', 'arizasi', 'arizali', 'arizalandi', 'olabilir', 'bisey', 'birsey', 'sey',
  // Uyarı ışığı sözcükleri her sistemde geçer; hangi sistem olduğunu yanındaki sözcük söyler (ABS ışığı, yağ lambası)
  'isigi', 'isik', 'isiklari', 'lamba', 'lambasi', 'lambalari', 'uyari', 'uyarisi',
  'etti', 'ettim', 'ediyor', 'ettik',
  'ikaz', 'ikazi', 'simge', 'simgesi', 'isaret', 'isareti',
]);

/** Türkçe karakterleri sadeleştirir, küçük harfe çevirir ve noktalamayı atar. */
export function normalizeTr(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/â/g, 'a')
    .replace(/î/g, 'i')
    .replace(/[^a-z0-9\s]/g, ' ');
}

/**
 * Sözcük başı (önek) kök bulma: Türkçe sondan eklemeli olduğundan "frenler", "frenlerken",
 * "frenden" gibi biçimler ortak öneklerde buluşur. Her sözcük için 3 ve 5 harflik önek
 * (F3 + F5) ile ardışık 5'lik önek çiftleri (bigram) özellik olarak kullanılır.
 */
export function tokenize(text: string): string[] {
  const words = normalizeTr(text)
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
  const f5 = words.map((w) => w.slice(0, 5));
  const out: string[] = [];
  for (const w of words) {
    out.push(w.slice(0, 5));
    if (w.length > 3) out.push(`${w.slice(0, 3)}~`);
  }
  // Ardışık kök çiftleri ("direk_titre") tek sözcüğün taşımadığı bağlamı yakalar
  for (let i = 1; i < f5.length; i++) out.push(`${f5[i - 1]}_${f5[i]}`);
  return out;
}

export type NBModel = {
  labels: string[];
  vocab: Set<string>;
  /** Her sınıftaki örnek sayısı (önsel olasılık için) */
  docCount: Record<string, number>;
  /** Sınıf → sözcük → frekans */
  tokenCount: Record<string, Record<string, number>>;
  /** Sınıftaki toplam sözcük sayısı */
  tokenTotal: Record<string, number>;
  totalDocs: number;
  /** Eğitimde geçen sözcükler ve sıklıkları (yazım hatası düzeltme için) */
  words: Map<string, number>;
};

export function trainNaiveBayes(samples: { text: string; label: string }[]): NBModel {
  const model: NBModel = { labels: [], vocab: new Set(), docCount: {}, tokenCount: {}, tokenTotal: {}, totalDocs: 0, words: new Map() };
  for (const { text, label } of samples) {
    if (!(label in model.docCount)) {
      model.labels.push(label);
      model.docCount[label] = 0;
      model.tokenCount[label] = {};
      model.tokenTotal[label] = 0;
    }
    model.docCount[label]++;
    model.totalDocs++;
    for (const w of normalizeTr(text).split(/\s+/)) if (w.length > 3) model.words.set(w, (model.words.get(w) ?? 0) + 1);
    for (const t of tokenize(text)) {
      model.vocab.add(t);
      model.tokenCount[label][t] = (model.tokenCount[label][t] ?? 0) + 1;
      model.tokenTotal[label]++;
    }
  }
  return model;
}

/** İki sözcük arasındaki düzenleme uzaklığı (Levenshtein); `max` aşılınca erken durur. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/**
 * Yazım hatası düzeltme: modelin tanımadığı sözcükleri eğitimde geçen en yakın sözcükle değiştirir
 * ("balta" → "balata", "amortisör" → "amortisor"). 5–6 harfte 1, daha uzunlarda 2 harf farka izin verilir.
 */
export function autocorrect(model: NBModel, text: string): string {
  const known = (w: string) => model.vocab.has(w.slice(0, 5)) || STOPWORDS.has(w);
  return normalizeTr(text)
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      if (w.length < 5 || known(w) || /\d/.test(w)) return w;
      const max = w.length >= 7 ? 2 : 1;
      let best: string | undefined;
      let bestScore = Infinity;
      for (const [cand, freq] of model.words) {
        // İlk iki harf tutmalı: yazım hataları genelde sözcük başında olmaz, anlamı değiştirmeyi önler (artınca ≠ açınca)
        if (cand[0] !== w[0] || cand[1] !== w[1]) continue;
        const d = editDistance(w, cand, max);
        // Uzaklık önce, eşitlikte sık geçen sözcük tercih edilir
        const score = d - freq / 1000;
        if (d <= max && score < bestScore) {
          best = cand;
          bestScore = score;
        }
      }
      return best ?? w;
    })
    .join(' ');
}

export type Prediction = { label: string; probability: number };

/**
 * Metnin her sınıfa ait olma olasılığını hesaplar (Laplace düzeltmeli, log uzayında).
 * `priorWeight` ile bağlama göre bazı sınıfların önsel olasılığı artırılabilir.
 * Metinde modelin tanıdığı hiçbir sözcük yoksa boş liste döner.
 */
export function predict(model: NBModel, text: string, priorWeight: Record<string, number> = {}): Prediction[] {
  const tokens = tokenize(text).filter((t) => model.vocab.has(t));
  if (tokens.length === 0) return [];
  const V = model.vocab.size;
  const scores = model.labels.map((label) => {
    let logP = Math.log(model.docCount[label] / model.totalDocs) + Math.log(priorWeight[label] ?? 1);
    const counts = model.tokenCount[label];
    const denom = model.tokenTotal[label] + V;
    for (const t of tokens) logP += Math.log(((counts[t] ?? 0) + 1) / denom);
    return { label, logP };
  });
  // softmax: log olasılıkları 0–1 aralığına çevir
  const max = Math.max(...scores.map((s) => s.logP));
  const exp = scores.map((s) => ({ label: s.label, e: Math.exp(s.logP - max) }));
  const sum = exp.reduce((a, b) => a + b.e, 0);
  return exp.map((x) => ({ label: x.label, probability: x.e / sum })).sort((a, b) => b.probability - a.probability);
}

/** Metindeki sözcüklerden kaçının model tarafından tanındığı (0–1). */
export function coverage(model: NBModel, text: string): number {
  const words = normalizeTr(text)
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
  if (words.length === 0) return 0;
  const known = (w: string) => model.vocab.has(w.slice(0, 5)) || (w.length > 3 && model.vocab.has(`${w.slice(0, 3)}~`));
  return words.filter(known).length / words.length;
}

/**
 * Metnin ne kadar ayırt edici olduğu (0–1): içindeki en "özgül" sözcüğün tek bir sınıfta yoğunlaşma oranı.
 * "ses geliyor" gibi her arızada geçen genel ifadeler düşük, "antifriz" gibi tek bir arızaya ait sözcükler yüksek çıkar.
 */
export function specificity(model: NBModel, text: string): number {
  let best = 0;
  for (const t of tokenize(text)) {
    if (!model.vocab.has(t)) continue;
    const rates = model.labels.map((l) => (model.tokenCount[l][t] ?? 0) / model.tokenTotal[l]);
    const sum = rates.reduce((a, b) => a + b, 0);
    if (sum > 0) best = Math.max(best, Math.max(...rates) / sum);
  }
  return best;
}

/**
 * Metindeki araç kanıtı: tam kök (5 harf) eşleşen sözcüklerden kaçı arıza sınıflarında, kaçı yalnızca
 * "ilgisiz" sınıfında geçiyor. "telefon", "bugün" gibi sözcükler ilgisiz kanıtıdır; 3 harflik önek benzerliği kanıt sayılmaz.
 */
export function evidence(model: NBModel, text: string, outLabel: string): { car: number; out: number } {
  let car = 0;
  let out = 0;
  for (const w of normalizeTr(text).split(/\s+/)) {
    if (w.length < 2 || STOPWORDS.has(w)) continue;
    const t = w.slice(0, 5);
    if (!model.vocab.has(t)) continue;
    const outCount = model.tokenCount[outLabel]?.[t] ?? 0;
    const carCount = model.labels.filter((l) => l !== outLabel).reduce((sum, l) => sum + (model.tokenCount[l][t] ?? 0), 0);
    if (carCount === 0 && outCount > 0) out++;
    else if (carCount >= 2 * outCount) car++;
  }
  return { car, out };
}
