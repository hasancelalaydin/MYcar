import { addDays, addMonths, addYears, daysUntil, formatDate, monthKey, relativeDays, todayISO } from '../date';

describe('tarih yardımcıları', () => {
  it.each([
    ['2026-01-31', 1, '2026-02-28'],
    ['2024-01-31', 1, '2024-02-29'],
    ['2026-10-15', 3, '2027-01-15'],
    ['2026-03-31', -1, '2026-02-28'],
    ['2026-12-01', 12, '2027-12-01'],
  ])('addMonths(%s, %i) = %s (ay sonu korunur)', (iso, m, expected) => {
    expect(addMonths(iso, m)).toBe(expected);
  });

  it('artık yıl 29 Şubat + 1 yıl = 28 Şubat', () => {
    expect(addYears('2024-02-29', 1)).toBe('2025-02-28');
  });

  it('gün ekleme ay ve yıl değiştirir', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });

  it('kalan gün hesabı', () => {
    expect(daysUntil(todayISO())).toBe(0);
    expect(daysUntil(addDays(todayISO(), 7))).toBe(7);
    expect(daysUntil(addDays(todayISO(), -2))).toBe(-2);
  });

  it('göreli metin', () => {
    expect(relativeDays(todayISO())).toBe('Bugün');
    expect(relativeDays(addDays(todayISO(), 1))).toBe('Yarın');
    expect(relativeDays(addDays(todayISO(), 5))).toBe('5 gün kaldı');
    expect(relativeDays(addDays(todayISO(), -5))).toBe('5 gün geçti');
  });

  it('biçim ve ay anahtarı', () => {
    expect(formatDate('2026-12-05')).toBe('05.12.2026');
    expect(monthKey('2026-12-05')).toBe('2026-12');
  });
});
