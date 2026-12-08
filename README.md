# Renk Akışı

Renkli sıvıları cam tüplerde sıraladığın sakin bir bulmaca oyunu. React ve TypeScript ile yazıldı;
tarayıcıda çalışır, Android için Capacitor paketleme altyapısı hazırdır. İnternet bağlantısı, hesap,
reklam ve uygulama içi satın alma yok.

> **Durum:** Web sürümü çalışır ve test edilmiştir. Android projesi (Capacitor) hazırdır, ancak
> APK derlemesi ve gerçek cihaz testi henüz yapılmadı. Oyun Google Play'de yayınlanmadı.

<p>
  <img src="docs/ekranlar/1-menu.png" width="200" alt="Ana menü: kaldığın bölüm ve iki paket">
  <img src="docs/ekranlar/2-oyun.png" width="200" alt="Klasik 37. bölüm, bir tüp seçili">
  <img src="docs/ekranlar/3-akis-kilidi.png" width="200" alt="Akış Kilidi 5. bölüm, kilitli tüp">
  <img src="docs/ekranlar/4-pastel-sembollu.png" width="200" alt="Pastel renkler ve sembollü görünüm">
</p>

## Oyun

- Bir tüpe dokun, sonra rengi dökmek istediğin tüpe dokun. Renk yalnızca aynı rengin üstüne ya da boş tüpe akar.
- Her tüp tek renkle dolduğunda bölüm biter. Süre sınırı yok, hamleler bitmez.
- Daha az hamleyle bitirince daha çok yıldız: her bölümün 3 ve 2 yıldız sınırı, bölümün en kısa çözümünden hesaplanır.
- Yardımlar: ipucu, geri alma ve ek boş tüp. Yardımsız en iyi sonuç ayrıca kaydedilir.
- **Klasik paket:** 100 bölüm. Öğretici bölümlerle başlar, renk ve tüp sayısı arttıkça zorlaşır.
- **Akış Kilidi paketi (bu oyuna özgü):** 10 bölüm. Bazı tüpler kilitli başlar; kilidin üstündeki
  anahtar rengin tüpünü tamamladığında kilit açılır. Kilitli tüpe dökülemez, ondan da alınamaz.
  Kilit durumu hamle geçmişinin parçasıdır: kilidi açan hamle geri alınırsa kilit yeniden kapanır.
- Bütün bölümler önceden üretildi ve her biri bir çözücüyle (A*) en kısa çözümü bulunarak doğrulandı.
  Testler, 110 bölüm tahtasının bayt bayt aynı kaldığını kontrol eder.
- Kişisel rekorlar, seviye haritası, isteğe bağlı günlük hedef ve rütbe.

## Erişilebilirlik ve ayarlar

- Canlı ve pastel renk modu.
- Sembollü görünüm: her renk bir şekille de gösterilir (daire, kare, üçgen, karo…); kilitlerde de.
- Hareketi azalt seçeneği; sistemin "hareketi azalt" ayarına da uyulur.
- Ses efektleri ve sakin arka plan müziği ayrı ayrı açılıp kapatılır. Sesler dosya değil, Web Audio ile kodda üretilir.
- Titreşim ayarı (destekleyen cihazlarda).

## Teknolojiler

| Alan | Kullanılan |
|---|---|
| Arayüz | React 19, TypeScript 5.9 |
| Derleme | Vite 8 |
| Test | Vitest 4 (272 test) |
| Mobil | Capacitor 8.4 (Android) |
| Simgeler | lucide-react |
| Yazı tipi | Nunito (uygulamanın içinde, yerel) |
| Çevrimdışı | Kendi yazdığımız küçük service worker eklentisi (`scripts/offlinePlugin.ts`) |

Bölüm çözücüsü bir Web Worker'da çalışır, böylece ipucu hesaplanırken arayüz donmaz.
Mimari ayrıntılar: [docs/MIMARI.md](docs/MIMARI.md). Zorluk ölçümü: [docs/DENGE-RAPORU.md](docs/DENGE-RAPORU.md).
Akış Kilidi tasarımı: [docs/AKIS-KILIDI-RAPORU.md](docs/AKIS-KILIDI-RAPORU.md).

## Kurulum ve çalıştırma

Gerekenler: Node.js 22.12 veya üstü (Capacitor CLI ve Vite 8 için).

```bash
git clone https://github.com/haticeozates/renk-akisi.git
cd renk-akisi
npm ci
npm run dev        # geliştirme sunucusu
npm test           # bütün testler
npm run build      # tür denetimi + üretim derlemesi (dist/)
npm run preview    # üretim derlemesini yerelde aç
```

Bölümleri yeniden üretmek için `npm run levels:generate` (Klasik) ve `npm run levels:flow` (Akış Kilidi).
Üretilen tahtalar değişirse regresyon testi bunu yakalar.

### Android

> Android paketleme altyapısı (Capacitor projesi, ikonlar, açılış ekranı, izinler) hazırdır. APK
> derlemesi ve gerçek cihaz testi henüz yapılmadı; aşağıdaki adımlar bu yüzden henüz doğrulanmış
> bir derleme sonucu değil, Capacitor'ın standart yoludur.

Gerekenler: Android Studio (veya Android SDK, platform 36) ve Java 21.

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

Uygulama kimliği `com.renkakisi.game`, `minSdk` 24, `targetSdk` 36. Depoda imzalama anahtarı yok;
yayın derlemesi için kendi anahtarını Android Studio'dan oluşturmalısın.

## Gizlilik

Oyun veriyi hiçbir sunucuya göndermez. İlerleme, ayarlar ve rastgele bir yerel oyuncu kimliği
cihazın uygulama depolamasında tutulur. Android'de sistem yedeklemesi açıksa Android bu verileri
kullanıcının kendi Google yedeğine ekleyebilir. Ayrıntılar: [public/privacy.html](public/privacy.html).

## Lisanslar

- Üçüncü taraf paketler ve yazı tipi: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- Görsel ve ses kaynakları: [docs/GORSEL-KAYNAKLARI.md](docs/GORSEL-KAYNAKLARI.md).
- Oyunun kendi kodu, bölümleri ve görselleri: © 2026 haticeozates, bütün hakları saklıdır. Bu depo
  incelenmek için herkese açıktır; açık kaynak lisansı verilmemiştir.

---

**English summary.** Renk Akışı ("Colour Flow") is a calm, offline water-sort puzzle built with React 19,
TypeScript and Vite. A Capacitor Android project is included, but an APK has not been built or
tested on a real device yet, and the game is not published on Google Play.
It has 100 classic levels and 10 levels of its own
"Flow Lock" mechanic (locked tubes that open when their key colour is completed). Every level is
pre-generated and proven solvable with an A* solver. No accounts, ads, analytics or network requests.
All rights reserved; no open-source license is granted. Third-party components keep their own
licenses (see THIRD_PARTY_NOTICES.md).
