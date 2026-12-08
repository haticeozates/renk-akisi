# Görsel, yazı tipi ve ses kaynakları

## Uygulama ikonu ve açılış görseli

Bütün ikon ve açılış dosyaları bu proje için özgün olarak çizildi. Başka bir oyundan ya da görsel
kütüphanesinden alınmış öğe yok. Çizim, oyunun kendi renkleriyle (lacivert zemin `#0b1630`–`#14284f`,
sıvı renkleri `styles.css` ile aynı) SVG olarak yazıldı; ana kaynak [docs/ikon/renk-akisi-ikon.svg](ikon/renk-akisi-ikon.svg).
PNG'ler bu SVG'den üretildi ve Pillow ile boyutlandırıldı.

| Dosya | Boyut | Kullanım |
|---|---|---|
| `public/icons/icon-1024.png` | 1024×1024 | Ana PNG (önbelleğe alınmaz) |
| `public/icons/icon-512.png`, `icon-192.png` | 512, 192 | PWA ikonları, `apple-touch-icon` |
| `public/icons/icon-maskable-512.png` | 512×512 | PWA maskable ikon |
| `public/favicon.png` | 48×48 | Tarayıcı sekmesi |
| `android/.../mipmap-*/ic_launcher_foreground.png`, `ic_launcher_background.png` | 108–432 | Android adaptive ikon katmanları |
| `android/.../mipmap-*/ic_launcher.png`, `ic_launcher_round.png` | 48–192 | Android 7 ve öncesi |
| `android/.../drawable-*/splash_icon.png` | 288–1152 | Android 12+ açılış ikonu |

Oyun içindeki marka işareti (`src/components/BrandMark.tsx`) aynı üç tüplü tasarımın 48×48 SVG
sürümü. Kilit simgesi (`LockGlyph`) ve renk sembolleri (`LiquidSymbol`) de bu proje için çizildi.

## Ekran görüntüleri

`docs/ekranlar/` altındaki görüntüler oyunun gerçek ekranlarıdır: tarayıcıda, örnek bir ilerleme
kaydıyla alındı ve yalnızca küçültüldü. Örnek kayıt depoda ve uygulama paketinde yer almaz.

## Yazı tipi

**Nunito**, SIL Open Font License 1.1. Telif: "Copyright 2014 The Nunito Project Authors".
Kaynak: resmi `google/fonts` deposu (`ofl/nunito/Nunito[wght].ttf`).

- `src/assets/fonts/nunito-latin-wght.woff`: değişken ağırlıklı (200–1000) Latin alt kümesi; bütün
  Türkçe harfleri içerir. Glif çizimleri değiştirilmedi.
- `src/assets/fonts/Nunito-OFL.txt`: lisans metni.
- Yazı tipi uygulamayla birlikte paketlenir; çalışırken internetten bir şey indirilmez.
- Nunito'da olmayan yıldız ve ok işaretleri, lucide simgeleriyle çizilir.

## Simgeler

Arayüz simgeleri `lucide-react` paketinden (ISC lisansı).

## Sesler

Ses dosyası yok. Bütün efektler ve müzik `src/game/sensoryFeedback.ts` içinde Web Audio ile kodla
üretilir.
