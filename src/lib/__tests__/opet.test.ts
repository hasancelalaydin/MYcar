import { parseOpet, provinceName } from '../opet';

describe('akaryakıt fiyatı ayrıştırma', () => {
  it('ilçeler arasından en düşük benzin ve motorin fiyatı alınır', () => {
    const json = [
      { prices: [{ productShortName: 'KURS', amount: 46.1 }, { productShortName: 'MT_ECO', amount: 47.9 }] },
      { prices: [{ productShortName: 'KURS', amount: 45.8 }, { productShortName: 'MT_ECO', amount: 48.2 }] },
    ];
    const p = parseOpet(json)!;
    expect(p.benzin).toBe(45.8);
    expect(p.dizel).toBe(47.9);
  });

  it('Eco motorin yoksa Ultra motorin kullanılır', () => {
    expect(parseOpet([{ prices: [{ productShortName: 'MT_ULT', amount: 49 }] }])!.dizel).toBe(49);
  });

  it.each([[null], [{}], [[]], [[{ prices: [{ productShortName: 'KURS', amount: -1 }] }]], [[{ prices: [{ productShortName: 'KURS', amount: 5000 }] }]]])(
    'geçersiz yanıt %p için undefined döner',
    (json) => {
      expect(parseOpet(json)).toBeUndefined();
    },
  );

  it('il kodundan il adı bulunur', () => {
    expect(provinceName(934)).toMatch(/İstanbul/);
  });
});
