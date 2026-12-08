# Renk Akışı — Kod mimarisi ve kayıt yapısı (Faz 5)

## Katmanlar

| Katman | Dosyalar | Görev |
|---|---|---|
| Oyun kuralları (saf TS) | `src/game/waterSort.ts`, `solver.ts`, `gameStatus.ts` ve diğer `src/game/*` | Dökme, çözüm, seviye üretimi, ödül hesapları. React'tan bağımsız, testli. |
| Paketler | `src/levels/classicPack.json`, `src/levels/flowLockPack.json`, `src/game/packs.ts`, `classicPack.ts`, `levelPack.ts`, `levelMetrics.ts` | Klasik paket (`classic-v2`, 100 sabit bölüm) ve Akış Kilidi paketi (`flow-lock-v1`, 10 bölüm): başlangıç tahtası, kilitler, doğrulanmış çözüm, yıldız eşikleri, zorluk ölçüleri. `packs.ts` iki paketi `classic` / `flow` adıyla açar. |
| Paket üreticiler | `scripts/generate-classic-pack.ts`, `scripts/generate-flow-pack.ts`, `scripts/run-levelgen.mjs`, `tsconfig.scripts.json` | `npm run levels:generate` klasik paketi ve `docs/DENGE-RAPORU.md`, `npm run levels:flow` Akış Kilidi paketini ve `docs/AKIS-KILIDI-RAPORU.md` dosyasını deterministik olarak üretir. Uygulama paket üretmez. |
| Oyun oturumu (saf TS) | `src/game/session.ts` | Dökme, geri alma, ek tüp, yeniden başlatma, seviye bitirme, paket değiştirme. Kayıt belgesini alır, yenisini ve bir olay döndürür. |
| Kayıt | `src/game/saveData.ts` | Sürümlü kayıt, doğrulama, eski kayıttan geçiş, bozuk kaydın yedeklenmesi. |
| Çözücü servisi | `src/services/solverProtocol.ts`, `solverClient.ts`, `src/workers/solver.worker.ts` | Yalnızca ipucu ve çıkmaz analizini Web Worker'da çalıştırır (çalışma anında bölüm üretme yolu Faz 4'te kaldırıldı). Worker yoksa aynı kodu ana iş parçacığında çalıştırır. |
| React hook'ları | `src/hooks/useGameSession.ts`, `usePourEffect.ts` | Durum, kalıcılık, worker istekleri ve eski sonuçları eleme; dökme animasyonu. |
| Ekranlar | `src/screens/MenuScreen.tsx`, `GameScreen.tsx` | Ana menü, oyun ekranı. |
| Bileşenler | `src/components/*` | Üst çubuk, tüp, yıldız, ortak pencere kabuğu, bölüm seçimi, ayarlar, kişisel rekorlar, ad düzenleme, bölüm sonu. |

## Akış Kilidi kuralı

- `GameState.locks` tüp başına bir anahtar renk ya da `null` tutar. Klasik tahtalarda alan yoktur.
- Kilit, o renkteki dört katman herhangi bir tüpte tamamlandığında açılır. Durum tahtadan hesaplanır (`isTubeLocked`): ayrı bir bayrak yoktur, bu yüzden geri alma kilidi geri kapatır, yeniden başlatma baştan kilitler ve kayıt yalnızca `locks` dizisini saklar.
- Açılan kilit bir daha kapanmaz: tamamlanmış renk tüpü kilit açıldıktan sonra yer değiştirse de tüp açık kalır.
- Kilitli tüpe dökme ve kilitli tüpten alma `pour` içinde reddedilir (`reason: 'locked'`); çözücü, ipucu ve çıkmaz algılayıcısı aynı `pour` ve `getAvailableMoves` yolunu kullanır.
- Durum anahtarına yalnızca kapalı kilitler eklenir; kilitsiz tahtaların anahtarı Faz 3 ile birebir aynıdır. Ek tüp kilitsiz eklenir.

## Çözücü sonuçları

`solve()` üç durumdan birini döndürür:

- `solved`: Çözüm hamleleri.
- `unsolvable`: Tüm erişilebilir durumlar sınır olmadan tarandı; çözüm yok (kanıt).
- `limit`: Düğüm, derinlik veya süre sınırına takıldı; çözülebilirlik hakkında bilgi yok. Oyun bunu "çözüm yok" diye göstermez.

`solveOptimal()` A* ile çalışır ve `optimal | unsolvable | limit` döndürür; `optimal` kanıtlanmış en kısa çözümdür. Paket üretimi ve testler bunu kullanır.

İpucu her zaman doğrulanmış bir çözümün ilk hamlesidir. Bölüm başında plan, paketteki doğrulanmış çözümdür. Bulunan çözüm bir plan olarak saklanır; oyuncu planı izledikçe ipucu aynı yoldan devam eder, bu yüzden ipuçlarını izlemek döngüye girmez.

## Kayıt biçimi (sürüm 4)

Tek anahtar: `renk-akisi-save`. İçerik `SaveData` (bkz. `saveData.ts`):

- `currentLevel`, `session` (tahta ve kilitler, başlangıç tahtası, geri alma geçmişi en fazla 300, hamle, kullanılan ek tüp, `completed`, son bitiş özeti, `levelId`, `assists`)
- `progress` (tamamlanan, seviye başına en iyi hamle ve yıldız, `milestoneClaims`: eski sandık hakları, yalnızca saklanır)
- `credits` (ipucu, geri alma, ek tüp), `daily` (isteğe bağlı günlük görev)
- `settings`, `player`
- `packId`, `levelRecords`, `legacy` (sürüm 3'ten)
- Sürüm 4 ile:
  - `activePack` (`classic` | `flow`) ve `parked`: etkin olmayan paketin ilerleme yuvası (`currentLevel`, `session`, `progress`, `levelRecords`). Paket değiştirmek yuvaları takas eder; klasik ve Akış Kilidi ilerlemesi hiç karışmaz.
  - `dailyLevels` (`date`, `keys`: `paket:bölümKimliği`): aynı bölüm aynı gün ödül ve görev ilerlemesi yalnızca bir kez verir.
  - `tutorialArchive`: değişen öğretici 3–5'in sürüm 3 kayıtları (rekor, en iyi hamle, yıldız, açık oturum).
- Emekli alanlar: `weekly` (haftalık görev verisi) ve `records` (eski kişisel rekor listesi) okunur ve aynen saklanır, ama artık yazılmaz ve yorumlanmaz.

Yıldız: paketteki en kısa çözüm L'den hesaplanır (3 yıldız ≤ L + max(1, ⌊0,1·L⌉), 2 yıldız ≤ L + max(3, ⌊0,35·L⌉), aksi halde 1). Biten bölüm en az 1 yıldız alır; hamle sayısı oyunu bitirmez. Her seviyede en fazla 1 ek tüp kullanılabilir. Yardım hakları bitse de bölüm oynanabilir.

Öğretici revizyonu: Klasik paket `classic-v2`. Bölüm 1–2 ve 6–100 Faz 3 ile birebir aynıdır. 3–5 yeni tahtalardır, kimlikleri `classic-003b`/`004b`/`005b` ve `replaces` alanı eski kimliği gösterir.

Sürüm geçişleri:

- 1 → 2 → 3 → 4: Eski anahtarlar okunur, silinmez.
- 2 → 3: Sağlam sürüm 2 belgesi önce `renk-akisi-save-v2-backup` anahtarına aynen kopyalanır. Yalnızca tahtası hâlâ aynı olan öğreticilerin (1–2) kaydı aktarılır; açılmış seviyeler korunur. Diğer prosedürel ilerleme `legacy` arşivinde kalır.
- 3 → 4: Sağlam sürüm 3 belgesi önce `renk-akisi-save-v3-backup` anahtarına aynen kopyalanır. Bölüm 3–5'in kaydı ve o bölümlerde açık oturum `tutorialArchive`'a taşınır (silinmez); yeni tahtalar tamamlanmış sayılmaz. Açılmış seviyeler, diğer bölümlerin rekorları, yıldızlar, haklar ve eski sandık hakları korunur.

Kurallar:

- Sürüm 1'in ayrı anahtarları yalnızca okunur, hiçbir zaman silinmez.
- Okunamayan ya da onarılan kayıt, değiştirilmeden önce `renk-akisi-save-backup-<zaman>` anahtarına kopyalanır.
- Çözülmüş bir tahta her zaman "ödülü verildi" sayılır; böylece hasarlı bir bayrak ödülü ikinci kez verdiremez.
- Ek tüp, geri alma geçmişindeki tahtalara da eklenir; geri alma tüpü geri götürmez. Yeniden başlatma başlangıç tahtasına döner; harcanan hak iade edilmez.

## Arayüz katmanı (Faz 5)

Oyun kuralları, bölüm tahtaları ve kayıt sürümü (4) değişmedi. Faz 5 yalnızca sunum, ses ve erişilebilirlik ekler.

- `game/preferences.ts`: `settings.prefs` (`music`, `symbols`, `reduceMotion`). İsteğe bağlı bir alan; eski kayıtlarda yoksa varsayılanlar (hepsi kapalı) kullanılır, kayıt sürümü artmaz. Hareket azaltma = kullanıcı ayarı VEYA sistemin `prefers-reduced-motion` ayarı.
- `game/colorSymbols.ts`: her rengin Türkçe adı ve özgün bir şekli (daire, üçgen, kare, baklava, yıldız, artı, altıgen, dalga). Ekran okuyucu metni `describeTube` ile üretilir: alttan üste katman sırası, boş yer, kilit durumu (anahtar rengiyle), tamamlandı/seçili.
- `game/boardLayout.ts`: tüp sayısı, kapasite ve tahta alanına göre satır/sütun ve tüp boyu. Dokunma hücresi (tüp + boşluk) en az 44 px; az tüplü tahtalar tek satır tercih eder.
- `game/moveTargets.ts`: seçili tüp için geçerli hedefler (gerçek `pour` kuralı, kilitler, son hamleyi geri alan dökme yasağı) ve bir hamlede açılan kilitler.
- `game/inputGate.ts`: dökme animasyonu süresince eşzamanlı (React durumundan bağımsız) giriş kapısı; hızlı çift dokunuşun ikinci hamle yapmasını engeller. Geri al / ek tüp / yeniden başlat kapıyı hemen açar.
- `game/pourAnimation.ts` → `getPourMotion`: kaynak tüpün hedef ağzına kalkıp 72° eğilmesi ve akış çizgisinin konumu. Süre 640 ms, hareket azaltmada 180 ms. (`getPourStreamGeometry` artık kullanılmıyor; testleri için tutuldu.)
- `game/sensoryFeedback.ts`: seçme, dökme (katman sayısı kadar "lık"), geçersiz hamle, tüp tamamlama, kilit açılması ve bölüm sonu efektleri; isteğe bağlı sakin müzik. Hepsi Web Audio ile çalışma anında sentezlenir, kayıtlı ses dosyası yoktur. Sayfa arka plana geçince (`visibilitychange`, `pagehide`) tüm ses ve müzik durur. Titreşim, kullanıcı sayfaya hiç dokunmadıysa denenmez.
- `ui/levelMap.ts`: paket başına kademe gruplu harita (tamam / şu an / açık / kilitli, yıldızlar).
- Bileşenler: `ModalShell` (Escape, odak tuzağı, odağın geri dönmesi), `Tube`, `LiquidSymbol`, `LockGlyph`, `BrandMark` (özgün SVG). `Topbar` kaldırıldı; üst çubuk artık `GameScreen` içinde.
- Bilerek değişen davranış: seçili tüpe tekrar dokunmak seçimi kaldırır. Sürükle-bırak isteğe bağlıdır; dokunarak seçme aynen çalışır.

## Kararlılık, çevrimdışı ve kayıt güvenliği (Faz 6)

Oyun kuralları, 110 bölümün tahtaları ve kayıt sürümü (4) yine değişmedi.

- **Çözülen ve açılan bölüm ayrımı** (`game/packCompletion.ts`): `progress.completed` yalnızca açılan en yüksek bölümü (kilit sınırını) gösterir. Bir bölümün çözülmüş sayılması için kaydı (`levelRecords`) olmalıdır. Rütbe, çözülen benzersiz klasik bölüm sayısından hesaplanır. "Paket tamam" (`packComplete`) için her bölüm çözülmüş olmalıdır. Son bölümü çözmek `lastLevel` alanıyla ayrıca işaretlenir; eksik bölümler `missingLevels` alanında listelenir.
- **Efekt zamanlayıcıları** (`game/effectTimers.ts`): kutlama, kilit açılma ve sarsılma gibi efekt zamanlayıcıları tek bir tahtaya bağlıdır. Seviye değişince, yeniden başlatınca, geri alınca, ek tüp eklenince ve menüye dönülünce hepsi iptal edilir. Bölüm sonu penceresi, son dökme animasyonu bittikten sonra açılır (`App`, `onAnimatingChange`).
- **İpucu**: cevap yalnızca soruldukları tahta hâlâ ekrandaysa kullanılır (`hintStillApplies`). Tahta değiştiyse hak düşmez ve oyuncuya söylenir. Seviye değişince, yeniden başlatınca ve paket değişince bekleyen arama durdurulur. Artık ekranda olmayan bir tahta için arka plan analizi de durdurulur; ancak oyuncu aynı worker'dan bir ipucu bekliyorsa durdurulmaz.
- **Gün değişimi**: `App` gece yarısında ve uygulama öne geldiğinde "bugün"ü yeniler (`msUntilNextDay`). Günlük ödül her zaman o anın tarihiyle hesaplanır.
- **Çevrimdışı** (`scripts/offlinePlugin.ts`, `scripts/serviceWorkerTemplate.ts`, `src/offline/registerServiceWorker.ts`):
  - Yalnızca üretim derlemesinde `dist/sw.js` üretilir. İçinde önbelleğe alınacak dosyaların listesi ve içerikten hesaplanan bir sürüm vardır.
  - Service worker yalnızca üretim web sürümünde (https ya da localhost) kaydedilir. Geliştirme sunucusunda ve Android uygulamasında kaydedilmez; geliştirme sunucusunda kalmış bir kayıt varsa kaldırılır.
  - Yeni sürüm arka planda kurulur ama açık oyunu devralmaz: `skipWaiting` yok, sayfa zorla yenilenmez. Eski önbellekler yalnızca yeni sürüm etkinleşince silinir ve yalnızca bu uygulamanınkiler (`renk-akisi-offline-` öneki) silinir.
- **Göreli yollar**: `base: './'`; manifest, simgeler ve gizlilik bağlantısı göreli. Oyun bir alt klasörden de çalışır.
- **Kayıt güvenliği** (`game/saveGuard.ts`, `saveData.ts`):
  - Başarısız yazma (depolama dolu) gizlenmez; oyuncuya uyarı gösterilir ve sonraki başarılı yazmada uyarı kalkar.
  - Daha yeni bir sürümün kaydı, yedeklenemeyen bozuk bir kayıt ya da tarayıcının depolamayı engellemesi durumunda kayda yazılmaz. Oyun bu durumu oyuncuya söyler.
  - Geçiş yedeklerinin (`-v2-backup`, `-v3-backup`, `-backup-<zaman>`) üzerine yazılmaz; farklı içerik numaralı yeni bir anahtara kopyalanır (`writeBackupOnce`).
- **Ayarlar**: "Sembollü görünüm" anahtarı. Sistem hareket azaltma ayarı açıksa "Hareketi azalt" anahtarı açık ve kilitli gösterilir.

## Marka ve mağaza hazırlığı (Faz 7)

- **İkonlar**: Yeni ve özgün "Üç tüp" ikonu. PWA (`any` + `maskable`), favicon, Android adaptive katmanları (ön: şeffaf `mipmap-*/ic_launcher_foreground.png`, arka: `mipmap-*/ic_launcher_background.png`) ve eski Android ikonları. Kaynak ve lisans: `docs/GORSEL-KAYNAKLARI.md`.
- **Açılış**:
  - Android 12+ sistem açılış ekranı lacivert zeminde (`@color/splash_background`, `#0B1630`) `@drawable/splash_icon` gösterir.
  - Açılıştan sonra pencere zemini ve Capacitor WebView zemini (`backgroundColor`) aynı renktedir. Böylece beyaz parlama oluşmaz.
  - Web'de `index.html` içindeki küçük satır içi stil, CSS gelmeden önce zemini laciverde boyar. `#root` içindeki ikon, React ilk kez çizdiğinde kendiliğinden kalkar; ek bekleme yoktur.
- **Gizlilik**: `public/privacy.html` koddaki gerçek duruma göre yeniden yazıldı: yerel kayıt, rastgele yerel oyuncu kimliği, Android sistem yedeklemesi. İletişim adresi kullanıcı kararıyla boş.
- Oyun mekaniği, bölümler ve oyun içi görsel tasarım değişmedi.

## Faz 8: yazı tipi, son metinler ve Android hazırlığı

- **Yazı tipi**: Nunito (SIL OFL 1.1) `src/assets/fonts/` altında yerel olarak paketlenir ve `styles.css` başındaki `@font-face` ile yüklenir (`font-display: swap`). Vite dosyayı adına hash ekleyerek `dist/assets/` altına koyar; service worker onu da önbelleğe alır. Çalışırken dış yazı tipi servisi kullanılmaz.
- **Nunito'da olmayan glifler**: ★ ☆ ← metin olarak yazılmaz. Rekorlar ekranında `StarRow`, HUD ve devam kartında satır içi lucide `Star` (`.inline-star`), kilit çipinde lucide `ArrowLeft` kullanılır. Ekran okuyucu metinleri (`aria-label`, `sr-only`) yıldız sayısını söylemeye devam eder.
- **Marka işareti**: `BrandMark.tsx` uygulama ikonuyla aynı üç tüplü tasarıma geçti.
- **Metinler**: rekorlar ekranındaki "Lv" yerine "Seviye". `allowBackup="true"` ile çelişmesin diye "yalnızca bu cihazda" ifadeleri oyundan, gizlilik sayfasından ve mağaza metninden kaldırıldı; oyunun veriyi hiçbir sunucuya göndermediği ve Android yedeklemesinin sistemin işi olduğu açıkça yazıyor.
- **Android**: manifeste `VIBRATE` izni eklendi (titreşim ayarı `navigator.vibrate` kullanıyor). `INTERNET` izni şimdilik duruyor; kaldırılması Android build ve cihaz testiyle birlikte ele alınacak. Android build ve cihaz testi bu fazda yapılamadı (Gradle ve emülatör dosyaları indirilmemişti; indirme onayı istendi).
