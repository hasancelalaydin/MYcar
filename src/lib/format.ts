export function formatMoney(n: number, digits = 0): string {
  if (!isFinite(n)) return '—';
  return (
    n.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits }) + ' ₺'
  );
}

export function formatNumber(n: number, digits = 0): string {
  if (!isFinite(n)) return '—';
  return n.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function formatKm(n: number): string {
  return `${formatNumber(n)} km`;
}

/** "1.250,50" veya "1250.5" gibi Türkçe/İngilizce girişleri sayıya çevirir. */
export function parseNumber(input: string): number | undefined {
  const s = input.trim().replace(/\s/g, '').replace(/₺|tl|km|kwh|lt|l$/gi, '');
  // Yalnızca rakam ve ayraç kabul edilir ("1e5", "0x10", "12a" sayı sayılmaz)
  if (!/^-?[\d.,]*\d[\d.,]*$/.test(s)) return undefined;
  let normalized: string;
  if (s.includes(',') && s.lastIndexOf('.') > s.lastIndexOf(',')) {
    // İngilizce biçim: virgül binlik, nokta ondalık ("1,250.50")
    normalized = s.replace(/,/g, '');
  } else if (s.includes(',')) {
    // Türkçe biçim: nokta binlik, virgül ondalık
    normalized = s.replace(/\./g, '').replace(',', '.');
  } else if ((s.match(/\./g) || []).length > 1) {
    normalized = s.replace(/\./g, '');
  } else if (/^\d{1,3}\.\d{3}$/.test(s)) {
    // "85.400" büyük olasılıkla binlik ayraçlı km
    normalized = s.replace('.', '');
  } else {
    normalized = s;
  }
  const n = Number(normalized);
  return isFinite(n) ? n : undefined;
}

/**
 * Litre ve birim fiyat gibi küçük ondalıklı değerler: binlik ayraç beklenmediğinden tek nokta her zaman
 * ondalıktır ("41.250" litre = 41,25; parseNumber bunu 41.250 olarak okurdu).
 */
export function parseDecimal(input: string): number | undefined {
  const oneDot = !input.includes(',') && (input.match(/\./g) || []).length === 1;
  return parseNumber(oneDot ? input.replace('.', ',') : input);
}

// Plakalarda Türkçe harf kullanılmaz; "i"/"ı" her zaman "I" olarak okunur.
function plateChars(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

/** Türk plakasını standart biçime getirir: "34abc123" -> "34 ABC 123" */
export function normalizePlate(input: string): string {
  const s = plateChars(input);
  const m = s.match(/^(\d{2})([A-Z]{1,3})(\d{2,5})$/);
  if (!m) return input.toUpperCase().trim();
  return `${m[1]} ${m[2]} ${m[3]}`;
}

export function isValidPlate(input: string): boolean {
  const s = plateChars(input);
  const m = s.match(/^(\d{2})([A-Z]{1,3})(\d{2,5})$/);
  if (!m) return false;
  const il = Number(m[1]);
  return il >= 1 && il <= 81;
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
