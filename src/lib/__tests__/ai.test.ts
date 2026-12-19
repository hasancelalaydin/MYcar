import { diagnose, faultModel } from '../ai/diagnose';
import { FAULTS } from '../ai/faults';
import { lexiconHits } from '../ai/lexicon';
import { autocorrect, normalizeTr, predict, tokenize, trainNaiveBayes } from '../ai/naiveBayes';
import { makeData, makeVehicle } from './fixtures';

describe('metin ön işleme', () => {
  it('Türkçe karakterler sadeleştirilir', () => {
    expect(normalizeTr('Şanzımandan ÖTÜYOR, ığ!')).toBe('sanzimandan otuyor  ig ');
  });

  it('önek kökler ve kök çiftleri üretilir', () => {
    const t = tokenize('frenler gıcırdıyor');
    expect(t).toEqual(expect.arrayContaining(['frenl', 'fre~', 'gicir', 'gic~', 'frenl_gicir']));
  });

  it('genel sözcükler (ışık, arıza) özellik sayılmaz', () => {
    expect(tokenize('ışık yandı arıza')).toEqual(tokenize('yandı'));
  });
});

describe('Naive Bayes sınıflandırıcı', () => {
  const model = trainNaiveBayes([
    { text: 'fren sesi', label: 'fren' },
    { text: 'balata bitti', label: 'fren' },
    { text: 'akü bitti marş yok', label: 'aku' },
  ]);

  it('olasılıklar toplamı 1 ve en olası sınıf ilk sıradadır', () => {
    const p = predict(model, 'fren balata');
    expect(p[0].label).toBe('fren');
    expect(p.reduce((s, x) => s + x.probability, 0)).toBeCloseTo(1);
  });

  it('önsel çarpan sonucu değiştirebilir', () => {
    expect(predict(model, 'bitti', { aku: 50 })[0].label).toBe('aku');
  });
});

describe('yazım hatası düzeltme', () => {
  const model = faultModel();
  it.each([
    ['radyatorden suyu akiyorr', 'radyator'],
  ])('"%s" içinde "%s" bulunur', (input, word) => {
    expect(autocorrect(model, input)).toContain(word);
  });
  it('yazım hatalı "amortsor" yine süspansiyona yönlendirilir', () => {
    expect(diagnose('amortsor ses yapiyor', makeData()).results[0].fault.id).toBe('suspansiyon');
  });
  it('kısa sözcüklere dokunulmaz', () => {
    expect(autocorrect(model, 'maçı izledim')).toBe(normalizeTr('maçı izledim').trim().replace(/\s+/g, ' '));
  });
});

describe('parça sözlüğü', () => {
  it.each([
    ['ABS lambası yandı', 'fren'],
    ['triger kayışı', 'kayis'],
    ['varyatörden ses', 'sanziman'],
    ['gidon titriyor', 'direksiyon'],
    ['bugün hava güzel', undefined],
  ])('"%s" -> %p', (text, id) => {
    const hits = lexiconHits(text);
    if (id) expect(hits).toContain(id);
    else expect(hits).toHaveLength(0);
  });
});

describe('arıza asistanı (eğitimde olmayan cümleler)', () => {
  const data = makeData();
  it.each([
    ['frene basınca gıcırtı geliyor', 'fren'],
    ['abs ışığı sürekli yanıyor', 'fren'],
    ['sabah araba zor çalışıyor marşa basınca tık tık yapıyor', 'aku'],
    ['motor ısındı ibre kırmızıya çıktı', 'sogutma'],
    ['ön lastik sürekli havasını kaybediyor', 'lastik'],
    ['tümseklerden geçerken tak tak ses geliyor', 'suspansiyon'],
    ['rölantide motor tekliyor', 'atesleme'],
    ['egzozdan mavi duman çıkıyor', 'yag'],
    ['vitese geçerken zorlanıyorum', 'sanziman'],
    ['klimadan sıcak hava geliyor', 'klima'],
    ['egzozdan çok ses geliyor delik olabilir', 'egzoz'],
    ['farlar yanmıyor', 'elektrik'],
    ['benzin kokusu geliyor', 'yakit'],
    ['direksiyon çok ağırlaştı', 'direksiyon'],
    ['motordan cırıltı geliyor ilk çalıştırınca', 'kayis'],
    ['motosikletin zinciri çok ses yapıyor', 'sanziman'],
  ])('"%s" -> %s', (text, expected) => {
    const d = diagnose(text, data);
    expect(d.understood).toBe(true);
    expect(d.results[0].fault.id).toBe(expected);
  });

  it.each(['bugün sinemaya gidelim', 'telefonumun şarjı bitti', 'matematik ödevim var', 'kedim hasta'])(
    'araçla ilgisiz "%s" reddedilir',
    (text) => {
      expect(diagnose(text, data).understood).toBe(false);
    },
  );

  it('yalnızca genel ifade ("ses geliyor") yeterli sayılmaz', () => {
    expect(diagnose('ses geliyor', data).understood).toBe(false);
  });

  it('en fazla 3 sonuç döner ve olasılığa göre sıralıdır', () => {
    const r = diagnose('frenden ses geliyor', data).results;
    expect(r.length).toBeLessThanOrEqual(3);
    for (let i = 1; i < r.length; i++) expect(r[i - 1].probability).toBeGreaterThanOrEqual(r[i].probability);
  });

  it('elektrikli araçta yağ/egzoz arızası gösterilmez', () => {
    const ev = makeVehicle({ fuelType: 'elektrik' });
    const d = diagnose('arabadan duman çıkıyor', makeData({ vehicles: [ev] }), ev);
    const ids = d.results.map((r) => r.fault.id);
    expect(ids).not.toContain('yag');
    expect(ids).not.toContain('egzoz');
  });

  it('triger zinciri motosiklet zinciriyle karışmaz', () => {
    expect(diagnose('triger zinciri ses yapıyor', data).results[0].fault.id).toBe('kayis');
  });

  it('zincir sesi otomobilde triger, motosiklette aktarma zinciri olarak yorumlanır', () => {
    const car = makeVehicle();
    const moto = makeVehicle({ id: 'm1', kind: 'motosiklet', brand: 'Yamaha', model: 'NMAX 125' });
    expect(diagnose('motordan zincir sesi geliyor', makeData({ vehicles: [car] }), car).results[0].fault.id).toBe('kayis');
    expect(diagnose('zincirden ses geliyor', makeData({ vehicles: [moto] }), moto).results[0].fault.id).toBe('sanziman');
  });

  it('motosiklette klima sonucu bastırılır', () => {
    const moto = makeVehicle({ kind: 'motosiklet', brand: 'Honda', model: 'PCX 125' });
    const d = diagnose('fan çalışmıyor', makeData({ vehicles: [moto] }), moto);
    expect(d.results[0]?.fault.id).not.toBe('klima');
  });

  it('her arıza sınıfının en az 15 eğitim cümlesi vardır', () => {
    for (const f of FAULTS) expect(f.examples.length).toBeGreaterThanOrEqual(15);
  });
});
