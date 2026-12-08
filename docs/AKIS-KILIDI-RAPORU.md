# Renk Akışı — Akış Kilidi paketi raporu

Bu dosya `npm run levels:flow` ile üretilir; elle düzenlenmez.

## Kural

- Bazı tüpler başlangıçta kilitlidir. Kilidin rengindeki dört katman tek bir tüpte tamamlandığında kilit açılır ve bir daha kapanmaz.
- Kilitli tüpe sıvı dökülemez ve kilitli tüpten sıvı alınamaz.
- Kilit durumu tahtadan hesaplanır; geri alma, yeniden başlatma, kayıt, ipucu ve çözücü aynı kuralı kullanır.

## Yöntem

- Her aday A* ile çözülür (400.000 düğüm, 20 sn). A* bitirirse çözüm kanıtlanmış en kısadır. Sınıra takılırsa yalnızca doğrulanmış bir çözüm saklanır ve "en kısa" denmez.
- Kilidin önemsiz olduğu adaylar (kilitsiz hali aynı uzunlukta ve aynı yoldan çözülen) alınmaz.
- Kilit renkleri ve tüp sırası dahil eşdeğer bulmacalar tekrar alınmaz.
- Bölümler zorluk puanına göre kesin artan sırada seçilir (puan klasik paketle aynı formül).

## Aday havuzu

Denenen: 480, çözümsüz: 225, sınıra takılan (çözümsüz kaldı): 0, en kısa kanıtlanamayan: 0, kilidi önemsiz: 84, eşdeğer: 0, havuz: 171, pakete alınan: 10.

## Bölümler

| No | Kimlik | Renk | Boş | Kilitli tüp | Çözüm | En kısa kanıtlı mı | Kilitsiz en kısa | 3★ ≤ | 2★ ≤ | Arama düğümü | Puan |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | flow-001 | 3 | 2 | 1 | 6 | evet | 5 | 7 | 9 | 7 | 22.76 |
| 2 | flow-002 | 3 | 2 | 1 | 8 | evet | 8 | 9 | 11 | 13 | 29.6 |
| 3 | flow-003 | 4 | 2 | 1 | 10 | evet | 10 | 11 | 14 | 19 | 36.14 |
| 4 | flow-004 | 4 | 2 | 1 | 10 | evet | 10 | 11 | 14 | 56 | 42.82 |
| 5 | flow-005 | 4 | 2 | 1 | 12 | evet | 12 | 13 | 16 | 104 | 48.76 |
| 6 | flow-006 | 5 | 2 | 1 | 16 | evet | 15 | 18 | 22 | 100 | 55.43 |
| 7 | flow-007 | 5 | 2 | 1 | 17 | evet | 17 | 19 | 23 | 280 | 62.75 |
| 8 | flow-008 | 7 | 2 | 2 | 22 | evet | 21 | 24 | 30 | 160 | 69.25 |
| 9 | flow-009 | 7 | 2 | 2 | 23 | evet | 23 | 25 | 31 | 433 | 75.09 |
| 10 | flow-010 | 7 | 2 | 2 | 23 | evet | 22 | 25 | 31 | 1271 | 81.2 |
