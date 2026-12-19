# MYcar – Dijital Araç Asistanı

Yapay zekâ destekli mobil araç asistanı: sigorta, kasko, muayene ve MTV tarihlerini hatırlatır; bakım ve yakıt kayıtlarını tek yerde toplayıp analiz eder, arızaların olası nedenini tahmin eder.
İstanbul Nişantaşı Üniversitesi · Bitirme Projesi · Hasan Celal Aydın

## Özellikler

| Özellik | Nerede | Ne yapar |
|---|---|---|
| Araç ekleme | Araçlarım → Araç ekle | Otomobil (38 marka, 292 model) veya motosiklet (22 marka, 299 model) seçimi (arama: "egea", "pcx"…; kasa tipi modelden gelir), listede yoksa elle giriş, plaka doğrulama, birden fazla araç. Motosiklette yakıt seçenekleri benzin/elektrik ile sınırlıdır |
| Hatırlatıcılar | Hatırlatıcı sekmesi | Trafik sigortası, kasko, muayene ve MTV. Sigortada başlangıçtan bitişi hesaplar (1 yıl) ve poliçe tutarını tutar; muayenede son tarih girilir; MTV’de Ocak ve Temmuz taksitleri ayrı hatırlatılır. Bitişten seçilen günlerde (varsayılan 30/7/3/1) ve son gün saat 12:00’de bildirim |
| Bakım defteri | Bakım sekmesi | Tarih, km, maliyet, servis kaydı. Yağ, filtre, fren, lastik, akü, triger (motosiklette zincir/varyatör) için araç türüne göre sonraki bakım km’sini önerir (değiştirilebilir; motosiklette aralıklar daha kısadır); kullanım modeliyle bu km’ye ulaşılacak tarihi tahmin edip bir hafta önce bildirim gönderir |
| Yakıt takibi | Yakıt sekmesi | Litre/fiyat/tutar otomatik hesap, fiş fotoğrafı, iki alım arasındaki km’den ortalama tüketim (L/100 km), aylık harcama grafiği |
| Yapay zekâ arıza asistanı | Ana sayfa → Yapay zekâ arıza asistanı | Belirtiyi serbest metinle yaz (“frenlerken gıcırtı geliyor”); Türkçe metin sınıflandırma modeli 14 arıza türünden en olası 3’ünü olasılığıyla, aciliyetini ve önerisini verir. Aracın verilerine (geciken bakım, mevsim, yaş, yakıt tipi) göre sonucu ağırlıklandırır, tek dokunuşla servis kaydı açar |
| Akıllı analiz | Ana sayfa → Akıllı analiz | Kullanım alışkanlığı modeli (günlük km), gelecek ay yakıt tahmini, olağan dışı tüketim (anomali) tespiti, km başı maliyet, kişisel tasarruf önerisi, arıza masrafı oranı, geciken bakımlar |
| Araç konumu | Ana sayfa → Park yerim | Park ettiğin yeri kaydet, adres + not + kat fotoğrafı, mesafe, haritada göster / yürüyerek yol tarifi |
| Ana sayfa | Ana Sayfa | Opet’ten canlı benzin/motorin fiyatı (şehre göre, Ayarlar’dan seçilir), bu ayki harcama, yaklaşan hatırlatmalar ve mevsime göre gündem (kış lastiği, MTV ayı, klima bakımı…) |

Tüm veriler telefonda saklanır, hesap açmak gerekmez.

## Ekran görüntüleri

| Ana sayfa · Hatırlatıcılar · Bakım | Yakıt · Akıllı analiz |
|---|---|
| ![Ana ekranlar](docs/ekranlar.png) | ![Analiz](docs/analiz.png) |

| Yapay zekâ arıza asistanı | Motosiklet desteği |
|---|---|
| ![Arıza asistanı](docs/asistan.png) | ![Motosiklet](docs/motosiklet.png) |

**Öne çıkanlar:** Expo / React Native + TypeScript, iOS-Android-web tek kod tabanı · cihazda çalışan Naive Bayes arıza asistanı (kör testte %96 doğruluk) · regresyonla bakım ve yakıt tahmini · sağlam z-skoru ile anomali tespiti · 172 Jest birim testi

## Telefonda denemek (en kolay yol)

1. Telefonuna **Expo Go** uygulamasını yükle (App Store / Google Play).
2. Bilgisayarda bu klasörde bir terminal aç ve çalıştır:
   ```bash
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
| Arıza asistanı | Çok terimli **Naive Bayes** metin sınıflandırma (Laplace düzeltmesi, Türkçe karakter sadeleştirme, **yazım hatası düzeltme** (Levenshtein uzaklığı), F3+F5 önek kök bulma, sözcük ikilileri; 375 eğitim cümlesi) + **parça sözlüğü** (ABS, katalizör, helezon… geçerse ilgili sistemin önseli ×12; “mavi duman”, “zincir” gibi kesin belirtilerde kural önceliği; hibrit kural + ML) + araçta olmayan sistemlerin elenmesi (elektrikli araçta yağ/egzoz, motosiklette klima) + araç verisine göre bağlamsal önsel ağırlıklar + ilgisiz metin için ret sınıfı | Serbest metin belirtiden arıza türü tahmini |
| Kullanım modeli | En küçük kareler **doğrusal regresyon** (tarih → km) | Günlük km, bakım km’sine ulaşma tarihi, gelecek ay yakıt harcaması |
| Anomali tespiti | **Sağlam z-skoru** (medyan + MAD, eşik 3,5) | Olağan dışı tüketim / hatalı kayıt tespiti; aykırı değerler ortalamaya katılmaz |

Birim testleri: `npm test` (Jest, 8 dosyada 171 test: hesaplamalar, kurallar, katalog, yapay zekâ).

Doğruluk testi: `npm run ai:test`
- **Raporda kullanılacak sonuç: kör test 2** (50 cümle). Son model bittikten sonra yazıldı ve ilk çalıştırmada ölçüldü: ilk tahmin **%96**, ilk 3 içinde %100. Bulunan 2 hata (DPF uyarısı, motordan cırıltı) ölçümden sonra düzeltildi.
- Kör test 1 (70 cümle) ilk ölçümde %97,1 çıktı; hataları sonradan düzeltildi.
- Geliştirme setleri (temel 60, zor 66, yazım hatalı/Türkçe karaktersiz 84 cümle) şu an %100. Hatalarına bakılarak geliştirildiği için iyimserdir. Geliştirmeden önce yazım hatalı sette ilk tahmin %85,7 idi.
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
  catalog.ts        Otomobil marka/model listesi ve arama
  motoCatalog.ts    Motosiklet marka/model listesi
  __tests__/        Jest birim testleri
src/components/     Ortak arayüz bileşenleri
```

## Geliştirici komutları

```bash
npx tsc --noEmit     # tip kontrolü
npx expo lint        # kod denetimi
npm test             # Jest birim testleri (171 test)
npm run ai:test      # yapay zekâ modellerinin doğruluk testi
```

## Gelecek planları

- Yakın benzin istasyonları ve fiyatları haritada
- Fiş fotoğrafından tutar ve litreyi otomatik okuma (OCR)
- Bulut yedekleme ve cihazlar arası senkronizasyon
