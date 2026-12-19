import {
  kindOf,
  nextMtvDeadline,
  suggestExpiry,
  suggestNextService,
  templatesFor,
  vehicleIcon,
} from '../knowledge';

describe('belge kuralları', () => {
  it.each([
    ['trafik', '2026-03-10', '2027-03-10'],
    ['kasko', '2026-03-10', '2027-03-10'],
    ['muayene', '2026-03-10', '2028-03-10'],
    ['mtv', '2026-03-10', '2026-07-31'],
  ] as const)('%s belgesi %s başlarsa %s biter', (type, from, expected) => {
    expect(suggestExpiry(type, from)).toBe(expected);
  });

  it.each([
    ['2026-01-05', '2026-01-31'],
    ['2026-01-31', '2026-01-31'],
    ['2026-02-01', '2026-07-31'],
    ['2026-07-31', '2026-07-31'],
    ['2026-08-01', '2027-01-31'],
    ['2026-12-19', '2027-01-31'],
  ])('MTV: %s tarihinden sonraki son ödeme günü %s', (from, expected) => {
    expect(nextMtvDeadline(from)).toBe(expected);
  });
});

describe('bakım kuralları araç türüne göre değişir', () => {
  const cats = (fuel: Parameters<typeof templatesFor>[0], kind?: Parameters<typeof templatesFor>[1]) =>
    templatesFor(fuel, kind).map((t) => t.category);

  it('benzinli otomobilde triger var, zincir yok', () => {
    expect(cats('benzin')).toContain('triger');
    expect(cats('benzin')).not.toContain('zincir');
  });
  it('elektrikli otomobilde yağ ve triger yok', () => {
    expect(cats('elektrik')).not.toContain('yag');
    expect(cats('elektrik')).not.toContain('triger');
  });
  it('motosiklette triger yerine zincir/varyatör var', () => {
    expect(cats('benzin', 'motosiklet')).toContain('zincir');
    expect(cats('benzin', 'motosiklet')).not.toContain('triger');
  });
  it('elektrikli motosiklette yağ değişimi yok', () => {
    expect(cats('elektrik', 'motosiklet')).not.toContain('yag');
  });

  it.each([
    ['yag', 'otomobil', 40000, '2026-01-15', 50000, '2027-01-15'],
    ['yag', 'motosiklet', 10000, '2026-01-15', 12000, '2026-07-15'],
    ['filtre', 'otomobil', 40000, '2026-01-15', 55000, '2027-01-15'],
    ['filtre', 'motosiklet', 10000, '2026-01-15', 22000, '2027-01-15'],
    ['fren', 'otomobil', 40000, '2026-01-15', 70000, undefined],
    ['fren', 'motosiklet', 10000, '2026-01-15', 25000, undefined],
    ['triger', 'otomobil', 40000, '2026-01-15', 130000, '2031-01-15'],
    ['zincir', 'motosiklet', 10000, '2026-01-15', 30000, undefined],
    ['periyodik', 'motosiklet', 10000, '2026-01-15', 16000, '2027-01-15'],
    ['aku', 'otomobil', 40000, '2026-01-15', undefined, '2030-01-15'],
    ['lastik', 'motosiklet', 10000, '2026-01-15', undefined, '2026-07-15'],
  ] as const)('%s (%s) %i km / %s -> sonraki %p km, %p', (cat, kind, km, date, nextKm, nextDate) => {
    expect(suggestNextService(cat, date, km, kind)).toEqual({ nextKm, nextDate });
  });

  it('eski kayıtlarda tür yoksa otomobil kabul edilir', () => {
    expect(kindOf({})).toBe('otomobil');
    expect(kindOf({ kind: 'motosiklet' })).toBe('motosiklet');
    expect(vehicleIcon({ kind: 'motosiklet' })).toBe('mc:motorbike');
    expect(vehicleIcon(undefined)).toBe('car-sport');
  });
});
