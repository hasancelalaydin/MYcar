# MYcar – Dijital Araç Asistanı

Sigorta, kasko, muayene ve MTV tarihlerini hatırlatan; bakım ve yakıt kayıtlarını tek yerde toplayıp analiz eden mobil uygulama.
İstanbul Nişantaşı Üniversitesi · Bitirme Projesi · Hasan Celal Aydın

## Özellikler

| Özellik | Nerede | Ne yapar |
|---|---|---|
| Araç ekleme | Araçlarım → Araç ekle | 25+ markadan model listesiyle hızlı seçim (arama: "egea", "clio"…; kasa tipi modelden gelir), listede yoksa elle giriş, plaka doğrulama, birden fazla araç |
| Hatırlatıcılar | Hatırlatıcı sekmesi | Trafik sigortası, kasko, muayene ve MTV. Başlangıç tarihinden bitişi otomatik hesaplar (sigorta 1 yıl, muayene 2 yıl, MTV Ocak/Temmuz taksiti). Bitişten seçilen günlerde (varsayılan 30/7/3/1) ve son gün saat 12:00’de bildirim |
| Bakım defteri | Bakım sekmesi | Tarih, km, maliyet, servis kaydı. Yağ, filtre, fren, lastik, akü, triger için sonraki bakımı (km veya tarih) otomatik planlar ve hatırlatır |
| Yakıt takibi | Yakıt sekmesi | Litre/fiyat/tutar otomatik hesap, fiş fotoğrafı, depo-dolu yöntemiyle gerçek L/100 km, aylık harcama grafiği |
| Akıllı analiz | Ana sayfa → Akıllı analiz | Tamamen cihaz üzerinde, API anahtarı gerekmez: tüketim artışı uyarısı, km başı maliyet, gelecek ay tahmini, arıza masrafı oranı, geciken bakımlar |
| Araç konumu | Ana sayfa → Park yerim | Park ettiğin yeri kaydet, adres + not + kat fotoğrafı, mesafe, haritada göster / yürüyerek yol tarifi |
| Ana sayfa | Ana Sayfa | Opet’ten canlı benzin/motorin fiyatı (şehre göre, Ayarlar’dan seçilir), bu ayki harcama, yaklaşan hatırlatmalar ve mevsime göre gündem (kış lastiği, MTV ayı, klima bakımı…) |

Tüm veriler telefonda saklanır, hesap açmak gerekmez.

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

## Canlı yakıt fiyatı

Benzin ve motorin fiyatları Opet’in resmi fiyat servisinden (opet.com.tr/akaryakit-fiyatlari sayfasının kaynağı) seçilen şehre göre alınır; uygulama açılınca, öne gelince ve açıkken 30 dakikada bir yenilenir. İnternet yoksa son bilinen fiyat gösterilir. Opet LPG fiyatı yayınlamadığı için LPG fiyatı son LPG alımından veya Ayarlar’dan alınır.

Web önizlemesinde tarayıcı Opet’e doğrudan bağlanamadığı için fiyat `src/app/api/yakit+api.ts` sunucu rotası üzerinden çekilir (bu yüzden `app.json` içinde `web.output: "server"`).

## Proje yapısı

```
src/app/            Ekranlar (Expo Router)
  (tabs)/           Alt menü: Ana Sayfa, Bakım, Yakıt, Hatırlatıcı, Araçlarım
  arac/ bakim/ yakit/ belge/   Ekleme/düzenleme formları
  park.tsx analiz.tsx ayarlar.tsx
src/lib/            İş mantığı
  opet.ts           Canlı yakıt fiyatı (Opet) ve il listesi
  knowledge.ts      Türkiye kuralları (sigorta, muayene, MTV, bakım aralıkları)
  analytics.ts      Akıllı analiz motoru
  notifications.ts  Hatırlatma bildirimleri
  store.tsx         Veri saklama (AsyncStorage)
  catalog.ts        Marka/model listesi
src/components/     Ortak arayüz bileşenleri
```

## Geliştirici komutları

```bash
npx tsc --noEmit     # tip kontrolü
npx expo lint        # kod denetimi
```

## Gelecek planları

- Yakın benzin istasyonları ve fiyatları haritada
- Kullanım alışkanlıklarına göre akıllı bakım ve tasarruf önerileri
- Bulut yedekleme ve cihazlar arası senkronizasyon
