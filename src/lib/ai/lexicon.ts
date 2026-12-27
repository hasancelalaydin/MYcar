// Parça / sistem sözlüğü: belirtide bir parçanın adı geçiyorsa (ABS, katalizör, helezon…) bu,
// "ses geliyor", "ışığı yanıyor" gibi her arızada geçen genel ifadelerden çok daha güçlü bir ipucudur.
// Naive Bayes az örnekle eğitildiğinden genel ifadeler bazen asıl ipucunu bastırır; bu sözlük o sınıfın
// önsel olasılığını yükselterek modele alan bilgisi ekler (hibrit model: kural + makine öğrenmesi).
// Desenler normalizeTr ile sadeleştirilmiş metinde aranır (ı→i, ş→s, ü→u …).

import type { FuelType, VehicleKind } from '../types';

import { normalizeTr } from './naiveBayes';

const LEXICON: [faultId: string, pattern: RegExp][] = [
  ['fren', /\b(abs|esp|balata|fren(?!lemenin)|kaliper|disk)/],
  ['aku', /\b(aku|alternator|mars motor|marsa bas|mars alm|mars (yok|agir|ses))/],
  ['sogutma', /\b(hararet|radyator|antifriz|termostat|devirdaim|su pompa|sogutma suyu|motor suyu|kayna|sicaklik (gost|art|yuksel|ibre)|buhar|fokurd|derece\w* (yuksel|art)|(yesil|pembe) (bir )?(renkli )?sivi|genlesme kab|ibre\w* kirmizi|(su|motor) sicaklig|sogutma fan|fan (donm|calism|devreye))/],
  ['lastik', /\b(lastik|teker|jant|balans|rot\b|rot ayar|patla|stepne|(saga|sola|bir tarafa|yana) (cek|kay|gid|git))/],
  ['suspansiyon', /\b(amortisor|helezon|yay\b|yaylar|salincak|rotil|z rot|burc|suspansiyon|zipl|yalpa|tangir|tingir|sallan|bozuk yol|parke|cukur|devril|kasis|tumsek)/],
  ['atesleme', /\b(buji|bobin|check engine|atesleme|tekli|motor (ariza )?(isig|lamba|uyari|ikaz|simge)|stop (et|ed)|ariza (isig|lamba)|rolanti|gaz kelebe|vakum|bogulu|bayili)/],
  ['yag', /\b(mavi duman|yag yak|yag eksil|yag sizd|yag damla|yag cubug|yag lamba|yag isig|yag (gosterge|basinc|seviye)|karter|motor yag)/],
  ['sanziman', /\b(vites|debriyaj|sanziman|volan|baski|varyator|(on|arka) disli|zincir disli)/],
  ['klima', /\b(klima|kalorifer|havalandirma|polen|kompresor|bugu\b|bugul|bugus|defrost|isitm|ufle|ic fan|isitici|isitma|ici isinm|icerisi isinm)/],
  ['egzoz', /\b(egzoz|katalizor|dpf|partikul|susturucu|manifold|siyah (duman|is\b)|(kap)?kara duman)/],
  ['elektrik', /\b(far\b|farlar|farim|farin|sigorta|airbag|hava yastig|korna|radyo|multimedya|merkezi kilit|kilit|kumanda|cam\w* dugme|kapi\w* (ac|kap|kilit)|silecek|sinyal|cam motor|cam dugme|ekran|teyp|ampul|cakmak|usb|cam (dugme|motor|acilm|kapanm|inmi|kalkm)|camlar (acilm|kapanm|inmi|kalkm))/],
  ['yakit', /\b(enjektor|yakit pompa|yakit filtre|benzin kokusu|mazot kokusu|yakit kokusu|depo kapag)/],
  ['direksiyon', /\b(direksiyon|hidrolik|kremayer|gidon)/],
  ['batarya', /\b(sarj (ol|et|kabl|soket|istasyon|yari|cok)|menzil|batarya|yuksek gerilim|hizli sarj)/],
  ['kayis', /\b(kayis|triger|gergi|cirla|ciril|vantilator)/],
];

/**
 * Yanıltıcı sözcükleri ayıklar: "kırmızı ışıkta beklerken" trafik ışığıdır (hararet ya da uyarı ışığı değil),
 * "silecek motoru" ve "cam motoru" da aracın motoru değildir.
 */
export function clarify(text: string): string {
  return normalizeTr(text)
    .replace(/\b(kirmizi|trafik) isi(kta|klarda|ginda|kda)\b/g, 'trafikte')
    .replace(/\b(silecek|cam) motor\w*/g, '$1');
}

/** Yalnızca otomobilde, yalnızca motosiklette ve yalnızca şarjlı araçta bulunan parçalar (belirti yanlış araçta sorulduysa anlaşılır). */
const CAR_PARTS: [part: string, pattern: RegExp][] = [
  ['Kapı', /\bkapi/],
  ['Cam', /\b((on|arka|yan) cam|camlar|cam (acil|kapan|inmi|kalk|dugme|motor|bugu)|cam$|cam )/],
  ['Silecek', /\bsilecek/],
  ['Hava yastığı', /\b(airbag|hava yastig)/],
  ['Emniyet kemeri', /\bemniyet kemer/],
  ['El freni', /\bel fren/],
  ['Stepne', /\bstepne/],
  ['Sunroof', /\b(sunroof|cam tavan|tavan cam)/],
  ['Dizel sistemi', /\b(dizel|mazot|dpf|partikul)/],
];
const MOTORCYCLE_PARTS: typeof CAR_PARTS = [
  ['Gidon', /\bgidon/],
  ['Ön çatal', /\b(on catal|catal kece|furs)/],
  ['Sele', /\bsele(?!k)/],
  ['Ayaklık', /\b(ayaklik|sehpa)/],
  ['Aktarma zinciri', /\b((on|arka) disli|zincir\w* (yagla|disli))/],
];
const ELECTRIC_PARTS: typeof CAR_PARTS = [
  ['Şarj sistemi', /\b(sarj (istasyon|kablo|soket)|hizli sarj|yuksek gerilim|batarya\w* menzil)/],
];

/** Belirtide, aracın türünde bulunmayan bir parça geçiyorsa parçanın adı. */
export function missingPart(text: string, kind: VehicleKind, fuel: FuelType): string | undefined {
  const t = prep(text);
  const lists = [kind === 'motosiklet' ? CAR_PARTS : MOTORCYCLE_PARTS];
  // Hibrit araçların bir bölümü de şarj edilir
  if (fuel !== 'elektrik' && fuel !== 'hibrit') lists.push(ELECTRIC_PARTS);
  return lists.flat().find(([, re]) => re.test(t))?.[0];
}

const prep = (text: string) => ` ${clarify(text).replace(/\s+/g, ' ')} `;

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
  ['yag', /\bmavi\w* (renkli )?(duman|tutu)/],
  // Hız arttıkça başlayan titreme balans sorunudur (direksiyonda hissedilse de)
  ['lastik', /\b(yuksek hiz\w*|otoyol\w*|otoban\w*|(9|1[0-9])0( ?km\w*)?( hiz\w*)?( ile| la| u| i)?)\b.*\b(titr|sallan)/],
  // Far ya da radyo açık unutulduysa sorun farda değil, boşalan aküdedir
  ['aku', /\bacik (unut|kal)\w*.*\b(calism|mars|acilm)/],
  ['elektrik', /\bgeri vites (lamba|isig)/],
  // Devir artıp hızın artmaması debriyajın kaçırdığını gösterir
  ['sanziman', /\bdevir\w* (art|yuksel)\w*.*\b(hiz\w* (art|yuksel)m|hizlanm|gitmi)/],
  ['sanziman', /\b(varyator|(on|arka) disli|zincir\w* (disli|sark|gevs|yagla|atiyor|atti|kop))/],
];

/** Otomobilde "motordan zincir sesi" triger zinciridir; motosiklette zincir aktarma organıdır. */
const MOTO_CHAIN = /\bzincir/;
const MOTO_WORDS = /\b(motosiklet|scooter|skuter)/;
/** Scooterda "kayış" varyatör kayışıdır. */
const MOTO_BELT = /\bkayis/;

export function definitiveHits(text: string, kind?: VehicleKind, fuel?: FuelType): string[] {
  const t = prep(text).replace(/triger zincir\w*/g, ' ');
  let out = DEFINITIVE.filter(([, re]) => re.test(t)).map(([id]) => id);
  // Otomobilde aktarma zinciri yoktur; gevşeyen ya da kopan zincir triger zinciridir
  if (kind === 'otomobil' && MOTO_CHAIN.test(t) && !/\bvaryator/.test(t)) out = [...out.filter((id) => id !== 'sanziman'), 'kayis'];
  if (!out.includes('sanziman') && MOTO_CHAIN.test(t) && (kind === 'motosiklet' || MOTO_WORDS.test(t))) out.push('sanziman');
  if (kind === 'motosiklet' && !out.includes('sanziman') && MOTO_BELT.test(t) && !/\b(triger|alternator)/.test(t)) out.push('sanziman');
  if (kind && /\bbagaj\w*( kapa\w*)? (acilm|kapanm|kilit)/.test(t)) out.push('elektrik');
  // Yakıtlı araçta düşen menzil batarya değil, artan tüketim belirtisidir
  if (fuel && fuel !== 'elektrik' && /\bmenzil/.test(t)) out.push('yakit');
  // Elektrikli araçta "çekmiyor" ateşleme değil, güç sınırlaması / batarya belirtisidir
  if (fuel === 'elektrik' && /\b(cekmi|hizlanmi|guc\w* (dus|yok|sinir))/.test(t)) out.push('batarya');
  return out;
}
