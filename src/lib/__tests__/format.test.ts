import { formatKm, formatMoney, isValidPlate, normalizePlate, parseNumber } from '../format';

describe('parseNumber: Türkçe ve İngilizce sayı girişleri', () => {
  it.each([
    ['1250', 1250],
    ['1.250,50', 1250.5],
    ['1250,5', 1250.5],
    ['1250.5', 1250.5],
    ['85.400', 85400],
    ['1.250.000', 1250000],
    [' 42,75 ', 42.75],
    ['500 ₺', 500],
    ['300 TL', 300],
    ['12000 km', 12000],
    ['0', 0],
  ])('"%s" -> %p', (input, expected) => {
    expect(parseNumber(input)).toBeCloseTo(expected as number);
  });

  it.each(['', '   ', 'abc', '12a'])('geçersiz giriş "%s" undefined döner', (input) => {
    expect(parseNumber(input)).toBeUndefined();
  });
});

describe('plaka', () => {
  it.each([
    ['34abc123', '34 ABC 123'],
    ['06 a 1234', '06 A 1234'],
    ['35 AB 12', '35 AB 12'],
    ['34 ıst 99', '34 IST 99'],
  ])('normalizePlate("%s") = "%s"', (input, expected) => {
    expect(normalizePlate(input)).toBe(expected);
  });

  it.each(['34 ABC 123', '06A1234', '81 Z 12', '01 AB 12345'])('geçerli plaka: %s', (p) => {
    expect(isValidPlate(p)).toBe(true);
  });

  it.each(['00 ABC 123', '82 ABC 123', '34 ABCD 12', '34 123', 'ABC 123', ''])('geçersiz plaka: "%s"', (p) => {
    expect(isValidPlate(p)).toBe(false);
  });
});

describe('biçimlendirme', () => {
  it('para birimi Türkçe ayraçla yazılır', () => {
    expect(formatMoney(1250)).toMatch(/1\.250 ₺/);
  });
  it('km biçimi', () => {
    expect(formatKm(85400)).toMatch(/85\.400 km/);
  });
  it('sonsuz değer tire olarak gösterilir', () => {
    expect(formatMoney(Infinity)).toBe('—');
  });
});
