// Yapay zekâ modüllerinin kullandığı temel istatistik/öğrenme fonksiyonları (bağımlılıksız).

export type LinearModel = {
  slope: number;
  intercept: number;
  /** Belirlilik katsayısı (0–1): modelin veriye ne kadar uyduğu */
  r2: number;
  n: number;
};

/** En küçük kareler yöntemiyle basit doğrusal regresyon: y = slope·x + intercept */
export function linearRegression(xs: number[], ys: number[]): LinearModel | undefined {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return undefined;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    sx += xs[i];
    sy += ys[i];
  }
  const mx = sx / n;
  const my = sy / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }
  if (sxx === 0) return undefined;
  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  const r2 = syy === 0 ? 1 : (sxy * sxy) / (sxx * syy);
  return { slope, intercept, r2, n };
}

export function median(values: number[]): number {
  if (values.length === 0) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Sağlam (robust) z-skoru: ortalama/standart sapma yerine medyan ve MAD kullanır,
 * böylece tek bir hatalı kayıt ölçütü bozmaz (Iglewicz & Hoaglin, 1993).
 * Kayıtlar birbirine çok yakınsa MAD sıfıra iner: ya hiçbir hata yakalanmaz ya da küçücük fark aykırı sayılır.
 * Bu yüzden MAD, medyanın %4'ünden küçük alınmaz (3,5 eşiğinde yaklaşık %21 sapmaya karşılık gelir).
 */
const MIN_MAD_RATIO = 0.04;

export function robustZScores(values: number[]): number[] {
  const med = median(values);
  const mad = Math.max(median(values.map((v) => Math.abs(v - med))), Math.abs(med) * MIN_MAD_RATIO);
  if (!mad) return values.map(() => 0);
  return values.map((v) => (0.6745 * (v - med)) / mad);
}

/** |z| bu değeri aşan ölçümler aykırı (anomali) kabul edilir. */
export const OUTLIER_Z = 3.5;
