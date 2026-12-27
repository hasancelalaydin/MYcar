import { catalogSize, findModel, fold, fuelsFor, searchCatalog } from '../catalog';
import type { VehicleKind } from '../types';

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
    ['touring 125 mh drift', 'motosiklet', 'Mondial'],
    ['cita', 'motosiklet', 'Kuba'],
  ] as const)('"%s" araması (%s) %s markasını bulur', (q, kind, brand) => {
    const hits = searchCatalog(q, kind);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].brand).toBe(brand);
  });

  it('otomobil aramasında motosiklet çıkmaz', () => {
    expect(searchCatalog('pcx', 'otomobil')).toHaveLength(0);
    expect(searchCatalog('egea', 'motosiklet')).toHaveLength(0);
  });

  it('boş arama tüm listeyi döndürür', () => {
    const size = catalogSize();
    expect(searchCatalog('').length).toBe(size.otomobil);
    expect(searchCatalog('', 'motosiklet').length).toBe(size.motosiklet);
    expect(size.otomobil).toBeGreaterThan(800);
    expect(size.motosiklet).toBeGreaterThan(3000);
  });

  it.each([
    ['Togg', 'T10X', true],
    ['Tesla', 'Model Y', true],
    ['BMW', 'CE 04', true],
    ['Mondial', 'Bella (Elektrikli)', true],
    ['Fiat', 'Egea', false],
    ['Honda', 'PCX 125', false],
  ])('%s %s yalnız elektrikli mi: %p', (brand, model, expected) => {
    const hit = searchCatalog(`${brand} ${model}`, 'otomobil')[0] ?? searchCatalog(`${brand} ${model}`, 'motosiklet')[0];
    expect(hit.fuels.join() === 'elektrik').toBe(expected);
  });

  it('motosiklette yalnızca benzin ve elektrik seçilebilir', () => {
    expect(fuelsFor('motosiklet')).toEqual(['benzin', 'elektrik']);
    expect(fuelsFor('otomobil')).toContain('lpg');
  });

  it.each([
    'otomobil',
    'motosiklet',
  ] as VehicleKind[])('%s kataloğunda tekrar eden model yok', (kind) => {
    const names = searchCatalog('', kind).map((h) => fold(`${h.brand}/${h.model.replace(/\+/g, 'plus')}`));
    expect(new Set(names).size).toBe(names.length);
  });

  it('gövde tipiyle yazılan arama modeli bulur', () => {
    expect(searchCatalog('egea sw')[0].model).toContain('Egea');
    expect(findModel('Fiat', 'Egea', 'otomobil')).toBeDefined();
  });
});
