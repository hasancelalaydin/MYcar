// Parça / sistem sözlüğü: belirtide bir parçanın adı geçiyorsa (ABS, katalizör, helezon…) bu,
// "ses geliyor", "ışığı yanıyor" gibi her arızada geçen genel ifadelerden çok daha güçlü bir ipucudur.
// Naive Bayes az örnekle eğitildiğinden genel ifadeler bazen asıl ipucunu bastırır; bu sözlük o sınıfın
// önsel olasılığını yükselterek modele alan bilgisi ekler (hibrit model: kural + makine öğrenmesi).
// Desenler normalizeTr ile sadeleştirilmiş metinde aranır (ı→i, ş→s, ü→u …).

import type { VehicleKind } from '../types';

import { normalizeTr } from './naiveBayes';

const LEXICON: [faultId: string, pattern: RegExp][] = [
  ['fren', /\b(abs|esp|balata|fren|kaliper|disk)/],
  ['aku', /\b(aku|alternator|mars motor|marsa bas|mars alm)/],
  ['sogutma', /\b(hararet|radyator|antifriz|termostat|devirdaim|su pompa|sogutma suyu|motor suyu|kayna|sicaklik (gost|art|yuksel|ibre)|(su|motor) sicaklig|sogutma fan|fan (donm|calism|devreye))/],
  ['lastik', /\b(lastik|teker|jant|balans|rot\b|rot ayar|patla|stepne|(saga|sola|bir tarafa|yana) (cek|kay))/],
  ['suspansiyon', /\b(amortisor|helezon|yay\b|yaylar|salincak|rotil|z rot|burc|suspansiyon|zipl|yalpa|tangir|tingir|sallan|bozuk yol|parke|cukur|kasis|tumsek)/],
  ['atesleme', /\b(buji|bobin|check engine|atesleme|tekli|motor (ariza )?(isig|lamba|uyari)|ariza (isig|lamba)|rolanti|gaz kelebe|vakum)/],
  ['yag', /\b(mavi duman|yag yak|yag eksil|yag sizd|yag damla|yag cubug|yag lamba|yag isig|karter|motor yag)/],
  ['sanziman', /\b(vites|debriyaj|sanziman|volan|baski|varyator|(on|arka) disli|zincir disli)/],
  ['klima', /\b(klima|kalorifer|havalandirma|polen|kompresor|bugu\b|bugul|bugus|defrost|isitm|ufle|ic fan|isitici|isitma|ici isinm|icerisi isinm)/],
  ['egzoz', /\b(egzoz|katalizor|dpf|partikul|susturucu|manifold)/],
  ['elektrik', /\b(far\b|farlar|farim|farin|sigorta|airbag|hava yastig|korna|radyo|multimedya|merkezi kilit|kilit|silecek|sinyal|cam motor|cam dugme|ekran|teyp|ampul|cakmak|usb|cam (dugme|motor|acilm|kapanm|inmi|kalkm)|camlar (acilm|kapanm|inmi|kalkm))/],
  ['yakit', /\b(enjektor|yakit pompa|yakit filtre|benzin kokusu|mazot kokusu|yakit kokusu|depo kapag)/],
  ['direksiyon', /\b(direksiyon|hidrolik|kremayer|gidon)/],
  ['kayis', /\b(kayis|triger|gergi|cirla|ciril|vantilator)/],
];

const prep = (text: string) => ` ${normalizeTr(text).replace(/\s+/g, ' ')} `;

/** Belirtide adı geçen parçaların ait olduğu arıza sınıfları. */
export function lexiconHits(text: string): string[] {
  const t = prep(text);
  return [...new Set(LEXICON.filter(([, re]) => re.test(t)).map(([id]) => id))];
}

/**
 * Tek başına arızayı belirleyen belirtiler (kural katmanı). Örneğin egzozdan çıkan mavi duman egzozun değil
 * motorun yağ yaktığını gösterir; motosiklet zinciri (triger zinciri değil) aktarma organıdır.
 */
const DEFINITIVE: [string, RegExp][] = [
  ['yag', /\bmavi (renkli )?(duman|tutu)/],
  ['sanziman', /\b(varyator|(on|arka) disli|zincir\w* (disli|sark|gevs|yagla|atiyor|atti|kop))/],
];

/** Otomobilde "motordan zincir sesi" triger zinciridir; motosiklette zincir aktarma organıdır. */
const MOTO_CHAIN = /\bzincir/;
const MOTO_WORDS = /\b(motosiklet|scooter|skuter)/;

export function definitiveHits(text: string, kind?: VehicleKind): string[] {
  const t = prep(text).replace(/triger zincir\w*/g, ' ');
  const out = DEFINITIVE.filter(([, re]) => re.test(t)).map(([id]) => id);
  if (!out.includes('sanziman') && MOTO_CHAIN.test(t) && (kind === 'motosiklet' || MOTO_WORDS.test(t))) out.push('sanziman');
  return out;
}
