# MYcar – Yapay Zekâ Destekli Dijital Araç Asistanı

Araç sahibi olmanın en can sıkıcı kısmı, takip edilmesi gereken şeylerin dağınık olması: sigorta poliçesi bir yerde, muayene tarihi akılda, bakım kayıtları servisin defterinde, yakıt fişleri cüzdanda. Tarih kaçınca ceza, bakım gecikince de beklenmedik masraf geliyor.

**MYcar** bunları tek bir uygulamada toplar. Otomobil ya da motosikletini eklersin; uygulama süreli işlemleri senin yerine takip edip zamanında hatırlatır, bakım ve yakıt kayıtlarından kullanım alışkanlığını öğrenir ve araçta bir sorun olduğunda belirtiyi kendi cümlenle yazmanı yeterli görür. Tüm yapay zekâ modelleri telefonun içinde çalışır; internet, hesap ya da sunucu gerekmez, veriler cihazdan çıkmaz.

> İstanbul Nişantaşı Üniversitesi · Bilgisayar Mühendisliği · Bitirme Projesi (2026) · Hasan Celal Aydın

<p align="center"><img src="docs/showcase-1.png" width="100%" alt="Ana sayfa, hatırlatıcılar, bakım defteri, yakıt takibi"></p>

## Neler yapar?

- 🔔 **Hatırlatıcılar** – Trafik sigortası, kasko, muayene ve MTV; son tarihten önce kademeli bildirim.
- 🛠️ **Bakım defteri** – Araç türüne göre (otomobil, motosiklet, elektrikli) sonraki bakım km'si ve tarihi önerisi, tahmini varış tarihi.
- ⛽ **Yakıt ve şarj takibi** – Opet'ten il bazlı canlı fiyat, otomatik L/100 km (elektriklide kWh/100 km) hesabı, aylık harcama listesi, kamerayla fiş fotoğrafı.
- 🤖 **Arıza asistanı** – "Frenlerken gıcırtı geliyor" gibi serbest metinden 14 arıza türü arasında en olası 3 neden, aciliyet ve öneri. Elektrikli araçlar için ayrıca batarya / şarj sınıfı vardır.
- 📊 **Akıllı analiz** – Gelecek ay yakıt gideri tahmini, olağan dışı tüketim tespiti, km başı maliyet ve tasarruf önerileri.
- 🏍️ **Geniş katalog** – 85 marka / 823 otomobil ve 78 marka / 3.208 motosiklet modeli (kaynak: TSB Kasko Değer Listesi); araç fotoğrafı, park yeri kaydı ve birden fazla araç desteği.
- ✅ **Hatalı giriş kontrolü** – Sayı kutularına harf yazılamaz; önceki kayıtla çelişen km reddedilir, fazladan sıfır gibi şüpheli km sorulur.

<p align="center"><img src="docs/showcase-2.png" width="100%" alt="Arıza asistanı, akıllı analiz, motosiklet ekleme, araçlarım"></p>

## Teknik öne çıkanlar

| | |
|---|---|
| **Platform** | Expo SDK 58 / React Native, TypeScript · iOS, Android ve web tek kod tabanı |
| **Arıza asistanı** | Cihazda eğitilen Naive Bayes metin sınıflandırıcı · kör testte ilk 3 tahminde **%94,8**, ilk tahminde %79,3 |
| **Tahmin** | Doğrusal regresyonla günlük km, bakım tarihi ve yakıt gideri |
| **Anomali** | Sağlam z-skoru (medyan + MAD) ile hatalı / olağan dışı kayıt tespiti |
| **Test** | Jest ile 270 birim testi |

## Telefonda denemek (en kolay yol)

1. Telefonuna **Expo Go** uygulamasını yükle (App Store / Google Play).
2. Bilgisayarda bu klasörde bir terminal aç ve çalıştır (`npm install` yalnızca ilk seferde gerekir):
   ```bash
   npm install
   npx expo start
   ```
3. Ekranda çıkan QR kodu telefonla okut (iPhone'da Kamera, Android'de Expo Go içinden). Telefon ve bilgisayar aynı Wi‑Fi'da olmalı.
   Aynı ağda değilseniz: `npx expo start --tunnel`

> Not: Bildirimler, kamera ve konum telefonda çalışır. Bilgisayarda `npx expo start --web` ile tarayıcı önizlemesi de açılabilir (bildirim hariç).

## Mağazaya yüklenebilir sürüm (APK / iOS)

Expo'nun bulut derleme servisi EAS kullanılır (Mac veya Android Studio gerekmez):

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile preview
```

- `preview` profili doğrudan telefona kurulabilen bir **APK** üretir. Google Play için `--profile production` (AAB) kullanılır.
- iOS için `--platform ios`; Apple Developer hesabı (yıllık 99 $) gerekir.
- Paket adı: `com.hasancelal.mycar` (`app.json` içinde değiştirilebilir).

## Yapay zekâ

Tüm modeller telefonda çalışır; internet, sunucu veya API anahtarı gerekmez, kullanıcının yazdıkları hiçbir yere gönderilmez. Kod: `src/lib/ai/`.

| Model | Yöntem | Ne için |
|---|---|---|
| Arıza asistanı | Çok terimli **Naive Bayes** metin sınıflandırma (Laplace düzeltmesi, Türkçe karakter sadeleştirme, **yazım hatası düzeltme** (Levenshtein uzaklığı), F3+F5 önek kök bulma, sözcük ikilileri; 460 eğitim cümlesi) + **parça sözlüğü** (ABS, katalizör, helezon… geçerse ilgili sistemin önseli ×12; “mavi duman”, “zincir” gibi kesin belirtilerde kural önceliği; hibrit kural + ML) + araçta olmayan sistemlerin elenmesi (elektrikli araçta yağ/egzoz, motosiklette klima; kullanıcıya “bu sistem aracında yok” denir) + araç verisine göre bağlamsal önsel ağırlıklar + ilgisiz metin için ret sınıfı | Serbest metin belirtiden arıza türü tahmini |
| Kullanım modeli | En küçük kareler **doğrusal regresyon** (tarih → km) | Günlük km, bakım km’sine ulaşma tarihi, gelecek ay yakıt harcaması |
| Anomali tespiti | **Sağlam z-skoru** (medyan + MAD, eşik 3,5) | Olağan dışı tüketim / hatalı kayıt tespiti; aykırı değerler ortalamaya katılmaz |

Birim testleri: `npm test` (Jest, 11 dosyada 270 test: hesaplamalar, kurallar, giriş kontrolleri, katalog, yapay zekâ).

Doğruluk testi: `npm run ai:test`
- **Kör test 5** (58 cümle; şu anki modelin sonucu). Model dondurulduktan sonra günlük konuşma diliyle yazıldı, eğitim cümlelerine çok benzeyen 12 cümle ölçümden önce çıkarıldı: ilk tahmin **%79,3** (46/58), ilk 3 içinde **%94,8** (55/58), ilgisiz cümle reddi 11/12. Önceki model aynı cümlelerde %74,1 ve %87,9 aldı. Hataları modele yansıtılmadı.
- 5 katlı çapraz doğrulama (10 tekrar, 14 sınıf): ilk tahmin %87,5, ilk 3 içinde %95,2; önceki modelde ilk tahmin %84,7 idi. Eğitim cümleleri de değiştiği için iki değer birebir kıyaslanamaz.
- Kör test 2 (50 cümle) önceki modelle ilk ölçümde ilk tahminde %96, ilk 3 içinde %100 aldı. Bulunan 2 hata (DPF uyarısı, motordan cırıltı) ölçümden sonra düzeltildi.
- Kör test 1 (70 cümle) ilk ölçümde %97,1 çıktı; hataları sonradan düzeltildi.
- Geliştirme setleri (temel 60, zor 66, yazım hatalı/Türkçe karaktersiz 84, set 3 ve set 4 60’ar cümle) şu an %98–100. Hatalarına bakılarak geliştirildiği için iyimserdir. Geliştirmeden önce yazım hatalı sette ilk tahmin %85,7 idi.
- Araçla ilgisiz cümleler: kör ilgisiz sette ilk ölçümde 6’dan 3’ü reddediliyordu; “araç kanıtı” kuralı eklenince 12/12 ve 6/6. Bu kural o sete bakılarak eklendiği için sonuç iyimserdir.

## Canlı yakıt fiyatı

Benzin ve motorin fiyatları Opet’in resmi fiyat servisinden (opet.com.tr/akaryakit-fiyatlari sayfasının kaynağı) seçilen şehre göre alınır; uygulama açılınca, öne gelince ve açıkken 30 dakikada bir yenilenir. İnternet yoksa son bilinen fiyat gösterilir. Opet LPG fiyatı yayınlamadığı için LPG fiyatı son LPG alımından veya Ayarlar’dan alınır.

Web önizlemesinde tarayıcı Opet’e doğrudan bağlanamadığı için fiyat `src/app/api/yakit+api.ts` sunucu rotası üzerinden çekilir (`app.json` içinde `expo-router` eklentisinin `apiRoutes` seçeneği açıktır).

## Proje yapısı

```
src/app/            Ekranlar (Expo Router)
  (tabs)/           Alt menü: Ana Sayfa, Bakım, Yakıt, Hatırlatıcı, Araçlarım
  arac/ bakim/ yakit/ belge/   Ekleme/düzenleme formları
  park.tsx analiz.tsx asistan.tsx ayarlar.tsx
src/lib/            İş mantığı
  opet.ts           Canlı yakıt fiyatı (Opet) ve il listesi
  knowledge.ts      Türkiye kuralları (sigorta, muayene, MTV, bakım aralıkları)
  analytics.ts      Akıllı analiz motoru
  ai/               Yapay zekâ: naiveBayes.ts, faults.ts (eğitim verisi), diagnose.ts, usage.ts, stats.ts
  notifications.ts  Hatırlatma bildirimleri
  store.tsx         Veri saklama (AsyncStorage)
  data.ts           Varsayılan veri ve eski sürüm verisini güncelleme
  validation.ts     Km kontrolleri (çelişen ve şüpheli değerler)
  catalog.ts        Otomobil ve motosiklet arama
  catalog-data.json TSB listesinden üretilen modeller (scripts/build-catalog.js); catalog-ek.json listede olmayanlar
  __tests__/        Jest birim testleri
src/components/     Ortak arayüz bileşenleri
```

## Geliştirici komutları

```bash
npx tsc --noEmit     # tip kontrolü
npx expo lint        # kod denetimi
npm test             # Jest birim testleri (270 test)
npm run ai:test      # yapay zekâ modellerinin doğruluk testi
```

## Gelecek planları

- Yakın benzin istasyonları ve fiyatları haritada
- Fiş fotoğrafından tutar ve litreyi otomatik okuma (OCR)
- Bulut yedekleme ve cihazlar arası senkronizasyon
