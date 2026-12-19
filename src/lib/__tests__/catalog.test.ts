import { CATALOG, catalogSize, fold, fuelsFor, isElectricOnly, searchCatalog } from '../catalog';
import { MOTO_CATALOG } from '../motoCatalog';

describe('araç kataloğu', () => {
  it('Türkçe karakterler aramada sadeleştirilir', () => {
    expect(fold('Çita 50RX Gold')).toBe('cita50rxgold');
    expect(fold('Citroën C-Elysée')).toBe('citroencelysee');
  });

  it.each([
    ['egea', 'otomobil', 'Fiat'],
    ['fiat eg', 'otomobil', 'Fiat'],
    ['clio', 'otomobil', 'Renault'],
    ['togg', 'otomobil', 'Togg'],
    ['pcx', 'motosiklet', 'Honda'],
    ['nmax', 'motosiklet', 'Yamaha'],
    ['drift', 'motosiklet', 'Mondial'],
    ['cita', 'motosiklet', 'Kuba'],
  ] as const)('"%s" araması (%s) %s markasını bulur', (q, kind, brand) => {
    const hits = searchCatalog(q, kind);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => h.brand === brand)).toBe(true);
  });

  it('otomobil aramasında motosiklet çıkmaz', () => {
    expect(searchCatalog('pcx', 'otomobil')).toHaveLength(0);
    expect(searchCatalog('egea', 'motosiklet')).toHaveLength(0);
  });

  it('boş arama tüm listeyi döndürür', () => {
    const size = catalogSize();
    expect(searchCatalog('').length).toBe(size.otomobil);
    expect(searchCatalog('', 'motosiklet').length).toBe(size.motosiklet);
    expect(size.otomobil).toBeGreaterThan(250);
    expect(size.motosiklet).toBeGreaterThan(250);
  });

  it.each([
    ['Togg', 'T10X', true],
    ['Tesla', 'Model Y', true],
    ['BMW Motorrad', 'CE 04 (Elektrikli)', true],
    ['Mondial', 'Bella (Elektrikli)', true],
    ['Fiat', 'Egea', false],
    ['Honda', 'PCX 125', false],
  ])('%s %s yalnız elektrikli mi: %p', (brand, model, expected) => {
    expect(isElectricOnly(brand, model)).toBe(expected);
  });

  it('motosiklette yalnızca benzin ve elektrik seçilebilir', () => {
    expect(fuelsFor('motosiklet')).toEqual(['benzin', 'elektrik']);
    expect(fuelsFor('otomobil')).toContain('lpg');
  });

  it.each([
    ['otomobil', CATALOG],
    ['motosiklet', MOTO_CATALOG],
  ] as const)('%s kataloğunda aynı marka içinde tekrar eden model yok', (_, catalog) => {
    for (const b of catalog) {
      const names = b.models.map((x) => x.name);
      expect(new Set(names).size).toBe(names.length);
    }
  });
});
