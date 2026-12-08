# Renk Akışı — Klasik paket denge raporu

Bu dosya `npm run levels:generate` ile üretilir; elle düzenlenmez.

## Yöntem

- Her bölümün çözümü A* ile aranır. Tahmin fonksiyonu (her renk için "içinde bulunduğu tüp sayısı − 1" toplamı) hiçbir zaman gerçek hamle sayısını aşmaz ve tutarlıdır; bu yüzden bulunan çözüm **kanıtlanmış en kısa çözümdür**. Sınır: 400.000 düğüm, 20 sn. Sınıra takılan veya çözümsüz adaylar pakete alınmaz.
- Her çözüm, oyunun kendi `pour` kuralıyla baştan sona oynatılarak doğrulanır.
- Renk adları ve tüp sırası değiştirilerek aynı kalan bulmacalar aynı sayılır ve tekrar alınmaz.
- Zorluk puanı = en kısa çözüm + karışıklık + 3·log2(arama düğümü) + 2·ortalama seçenek + 8·(2 − boş tüp).
- 6–100 arası bölümler puana göre kesin artan sırada seçilir. "Bir öncekinden zor" yalnızca puan arttığında söylenir.
- Faz 4: öğretici 3–5 daha sade tahtalarla değiştirildi ve yeni kimlik aldı (`classic-003b`, `classic-004b`, `classic-005b`). 1–2 ve 6–100 paket v1 ile birebir aynı. Seviye 6 (puan 15,09) öğreticilerden düşük puanlı; 6–100 değiştirilmediği için bu basamak kalıyor.
- Yıldız: en kısa çözüm L ise 3 yıldız ≤ L + max(1, ⌊0,1·L⌉), 2 yıldız ≤ L + max(3, ⌊0,35·L⌉), aksi halde 1 yıldız.

## Aday havuzu

Denenen: 1668, çözümsüz: 1313, sınıra takılan: 0, eşdeğer (tekrar): 0, havuz: 347, pakete alınan: 100.

## Seviye aralıkları

| Aralık | Zorluk | Renk | Boş tüp | En kısa çözüm | Puan |
|---|---|---|---|---|---|
| 1–5 | Öğretici | 2–4 | 1–2 | 2–7 | 11–30.56 |
| 6–20 | Kolay | 3–4 | 2–2 | 3–8 | 15.09–33.38 |
| 21–40 | Orta | 3–5 | 2–2 | 8–13 | 33.64–46.66 |
| 41–60 | Zor | 4–6 | 1–2 | 12–18 | 47.93–65.32 |
| 61–80 | Uzman | 5–8 | 1–2 | 16–26 | 65.82–83.45 |
| 81–100 | Usta | 7–8 | 2–2 | 22–28 | 85.1–101.78 |

## Bölümler

| No | Kimlik | Zorluk | Renk | Boş | En kısa | 3★ ≤ | 2★ ≤ | Karışıklık | Ort. seçenek | Arama düğümü | Puan | Öncekinden zor? |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | classic-001 | Öğretici | 2 | 2 | 2 | 3 | 5 | 1 | 2.5 | 2 | 11 | – |
| 2 | classic-002 | Öğretici | 3 | 1 | 4 | 5 | 7 | 3 | 3.5 | 4 | 28 | evet |
| 3 | classic-003b | Öğretici | 3 | 2 | 6 | 7 | 9 | 4 | 4.33 | 9 | 28.17 | evet |
| 4 | classic-004b | Öğretici | 3 | 2 | 7 | 8 | 10 | 6 | 4 | 7 | 29.42 | evet |
| 5 | classic-005b | Öğretici | 4 | 2 | 7 | 8 | 10 | 6 | 4.57 | 7 | 30.56 | evet |
| 6 | classic-006 | Kolay | 3 | 2 | 3 | 4 | 6 | 2 | 2.67 | 3 | 15.09 | hayır |
| 7 | classic-007 | Kolay | 3 | 2 | 5 | 6 | 8 | 4 | 3.2 | 5 | 22.37 | evet |
| 8 | classic-008 | Kolay | 3 | 2 | 6 | 7 | 9 | 5 | 3.17 | 7 | 25.76 | evet |
| 9 | classic-009 | Kolay | 3 | 2 | 6 | 7 | 9 | 4 | 3.17 | 9 | 25.85 | evet |
| 10 | classic-010 | Kolay | 3 | 2 | 6 | 7 | 9 | 5 | 3.33 | 7 | 26.08 | evet |
| 11 | classic-011 | Kolay | 3 | 2 | 6 | 7 | 9 | 5 | 3.17 | 12 | 28.09 | evet |
| 12 | classic-012 | Kolay | 3 | 2 | 7 | 8 | 10 | 6 | 3.71 | 7 | 28.84 | evet |
| 13 | classic-013 | Kolay | 3 | 2 | 7 | 8 | 10 | 6 | 3.43 | 8 | 28.86 | evet |
| 14 | classic-014 | Kolay | 3 | 2 | 7 | 8 | 10 | 6 | 3.43 | 9 | 29.37 | evet |
| 15 | classic-015 | Kolay | 3 | 2 | 6 | 7 | 9 | 5 | 3.83 | 16 | 30.66 | evet |
| 16 | classic-016 | Kolay | 4 | 2 | 7 | 8 | 10 | 6 | 4.14 | 9 | 30.79 | evet |
| 17 | classic-017 | Kolay | 3 | 2 | 7 | 8 | 10 | 6 | 3.57 | 13 | 31.24 | evet |
| 18 | classic-018 | Kolay | 3 | 2 | 7 | 8 | 10 | 5 | 4.29 | 17 | 32.84 | evet |
| 19 | classic-019 | Kolay | 3 | 2 | 8 | 9 | 11 | 7 | 3.63 | 12 | 33.01 | evet |
| 20 | classic-020 | Kolay | 3 | 2 | 8 | 9 | 11 | 7 | 4 | 11 | 33.38 | evet |
| 21 | classic-021 | Orta | 3 | 2 | 8 | 9 | 11 | 6 | 3.13 | 22 | 33.64 | evet |
| 22 | classic-022 | Orta | 3 | 2 | 8 | 9 | 11 | 7 | 3.63 | 14 | 33.68 | evet |
| 23 | classic-023 | Orta | 3 | 2 | 8 | 9 | 11 | 6 | 3.25 | 24 | 34.25 | evet |
| 24 | classic-024 | Orta | 3 | 2 | 8 | 9 | 11 | 7 | 4.38 | 13 | 34.86 | evet |
| 25 | classic-025 | Orta | 3 | 2 | 8 | 9 | 11 | 6 | 3.13 | 31 | 35.12 | evet |
| 26 | classic-026 | Orta | 3 | 2 | 8 | 9 | 11 | 6 | 4.25 | 20 | 35.47 | evet |
| 27 | classic-027 | Orta | 3 | 2 | 8 | 9 | 11 | 6 | 3.75 | 30 | 36.22 | evet |
| 28 | classic-028 | Orta | 3 | 2 | 8 | 9 | 11 | 6 | 4.13 | 39 | 38.12 | evet |
| 29 | classic-029 | Orta | 4 | 2 | 9 | 10 | 12 | 8 | 4 | 21 | 38.18 | evet |
| 30 | classic-030 | Orta | 4 | 2 | 9 | 10 | 12 | 8 | 4.44 | 21 | 39.06 | evet |
| 31 | classic-031 | Orta | 3 | 2 | 9 | 10 | 12 | 8 | 4 | 28 | 39.42 | evet |
| 32 | classic-032 | Orta | 3 | 2 | 9 | 10 | 12 | 8 | 3.67 | 35 | 39.73 | evet |
| 33 | classic-033 | Orta | 3 | 2 | 9 | 10 | 12 | 8 | 3.78 | 38 | 40.3 | evet |
| 34 | classic-034 | Orta | 3 | 2 | 9 | 10 | 12 | 7 | 4 | 51 | 41.02 | evet |
| 35 | classic-035 | Orta | 4 | 2 | 10 | 11 | 14 | 7 | 3 | 79 | 41.91 | evet |
| 36 | classic-036 | Orta | 4 | 2 | 11 | 12 | 15 | 9 | 4.91 | 21 | 43 | evet |
| 37 | classic-037 | Orta | 4 | 2 | 11 | 12 | 15 | 9 | 4 | 47 | 44.66 | evet |
| 38 | classic-038 | Orta | 5 | 2 | 13 | 14 | 18 | 11 | 4.08 | 19 | 44.9 | evet |
| 39 | classic-039 | Orta | 4 | 2 | 11 | 12 | 15 | 10 | 4.18 | 52 | 46.46 | evet |
| 40 | classic-040 | Orta | 4 | 2 | 11 | 12 | 15 | 9 | 4.82 | 51 | 46.66 | evet |
| 41 | classic-041 | Zor | 5 | 2 | 13 | 14 | 18 | 11 | 5 | 25 | 47.93 | evet |
| 42 | classic-042 | Zor | 5 | 2 | 12 | 13 | 16 | 11 | 5 | 42 | 49.18 | evet |
| 43 | classic-043 | Zor | 4 | 2 | 12 | 13 | 16 | 10 | 3.67 | 117 | 49.95 | evet |
| 44 | classic-044 | Zor | 4 | 2 | 12 | 13 | 16 | 10 | 3.5 | 140 | 50.39 | evet |
| 45 | classic-045 | Zor | 5 | 2 | 14 | 15 | 19 | 13 | 5.57 | 20 | 51.11 | evet |
| 46 | classic-046 | Zor | 4 | 2 | 13 | 14 | 18 | 11 | 4.77 | 72 | 52.05 | evet |
| 47 | classic-047 | Zor | 5 | 2 | 15 | 17 | 20 | 13 | 5.47 | 27 | 53.2 | evet |
| 48 | classic-048 | Zor | 4 | 2 | 13 | 14 | 18 | 11 | 3.77 | 175 | 53.89 | evet |
| 49 | classic-049 | Zor | 5 | 2 | 14 | 15 | 19 | 12 | 4.14 | 114 | 54.78 | evet |
| 50 | classic-050 | Zor | 6 | 1 | 15 | 17 | 20 | 14 | 1.93 | 31 | 55.72 | evet |
| 51 | classic-051 | Zor | 6 | 1 | 16 | 18 | 22 | 15 | 1.75 | 26 | 56.6 | evet |
| 52 | classic-052 | Zor | 6 | 1 | 15 | 17 | 20 | 14 | 1.73 | 54 | 57.72 | evet |
| 53 | classic-053 | Zor | 6 | 1 | 16 | 18 | 22 | 15 | 1.75 | 42 | 58.68 | evet |
| 54 | classic-054 | Zor | 5 | 2 | 14 | 15 | 19 | 12 | 4.36 | 301 | 59.42 | evet |
| 55 | classic-055 | Zor | 5 | 2 | 15 | 17 | 20 | 12 | 4 | 353 | 60.39 | evet |
| 56 | classic-056 | Zor | 6 | 2 | 15 | 17 | 20 | 13 | 4 | 341 | 61.24 | evet |
| 57 | classic-057 | Zor | 5 | 2 | 15 | 17 | 20 | 13 | 5.4 | 225 | 62.24 | evet |
| 58 | classic-058 | Zor | 6 | 1 | 18 | 20 | 24 | 16 | 2 | 53 | 63.18 | evet |
| 59 | classic-059 | Zor | 5 | 2 | 15 | 17 | 20 | 13 | 4.87 | 449 | 64.17 | evet |
| 60 | classic-060 | Zor | 6 | 2 | 18 | 20 | 24 | 16 | 5.61 | 104 | 65.32 | evet |
| 61 | classic-061 | Uzman | 7 | 1 | 19 | 21 | 26 | 17 | 2.32 | 53 | 65.82 | evet |
| 62 | classic-062 | Uzman | 6 | 2 | 17 | 19 | 23 | 14 | 4.41 | 503 | 66.74 | evet |
| 63 | classic-063 | Uzman | 6 | 2 | 17 | 19 | 23 | 14 | 3.82 | 820 | 67.68 | evet |
| 64 | classic-064 | Uzman | 6 | 2 | 18 | 20 | 24 | 16 | 3.89 | 503 | 68.7 | evet |
| 65 | classic-065 | Uzman | 6 | 2 | 16 | 18 | 22 | 14 | 6 | 576 | 69.51 | evet |
| 66 | classic-066 | Uzman | 7 | 1 | 21 | 23 | 28 | 20 | 1.76 | 64 | 70.52 | evet |
| 67 | classic-067 | Uzman | 6 | 2 | 18 | 20 | 24 | 16 | 3.94 | 921 | 71.42 | evet |
| 68 | classic-068 | Uzman | 5 | 2 | 18 | 20 | 24 | 15 | 4.89 | 920 | 72.32 | evet |
| 69 | classic-069 | Uzman | 6 | 2 | 17 | 19 | 23 | 15 | 5.53 | 1062 | 73.22 | evet |
| 70 | classic-070 | Uzman | 7 | 1 | 22 | 24 | 30 | 20 | 2 | 108 | 74.26 | evet |
| 71 | classic-071 | Uzman | 8 | 1 | 23 | 25 | 31 | 21 | 2 | 84 | 75.18 | evet |
| 72 | classic-072 | Uzman | 7 | 2 | 20 | 22 | 27 | 18 | 4.8 | 705 | 75.98 | evet |
| 73 | classic-073 | Uzman | 6 | 2 | 19 | 21 | 26 | 17 | 4.74 | 1430 | 76.93 | evet |
| 74 | classic-074 | Uzman | 8 | 1 | 25 | 28 | 34 | 22 | 1.96 | 81 | 77.94 | evet |
| 75 | classic-075 | Uzman | 7 | 2 | 21 | 23 | 28 | 19 | 4.67 | 895 | 78.76 | evet |
| 76 | classic-076 | Uzman | 7 | 2 | 21 | 23 | 28 | 18 | 4.81 | 1358 | 79.84 | evet |
| 77 | classic-077 | Uzman | 6 | 2 | 20 | 22 | 27 | 17 | 5.2 | 2352 | 81 | evet |
| 78 | classic-078 | Uzman | 7 | 1 | 25 | 28 | 34 | 21 | 2.2 | 223 | 81.8 | evet |
| 79 | classic-079 | Uzman | 7 | 2 | 20 | 22 | 27 | 18 | 5.5 | 2312 | 82.52 | evet |
| 80 | classic-080 | Uzman | 8 | 1 | 26 | 29 | 35 | 23 | 2.27 | 158 | 83.45 | evet |
| 81 | classic-081 | Usta | 8 | 2 | 24 | 26 | 32 | 21 | 4.92 | 1087 | 85.1 | evet |
| 82 | classic-082 | Usta | 8 | 2 | 22 | 24 | 30 | 19 | 6.55 | 1473 | 85.67 | evet |
| 83 | classic-083 | Usta | 8 | 2 | 23 | 25 | 31 | 20 | 4.48 | 2731 | 86.21 | evet |
| 84 | classic-084 | Usta | 7 | 2 | 23 | 25 | 31 | 21 | 4.83 | 2279 | 87.12 | evet |
| 85 | classic-085 | Usta | 8 | 2 | 25 | 28 | 34 | 21 | 4.2 | 2349 | 87.99 | evet |
| 86 | classic-086 | Usta | 8 | 2 | 26 | 29 | 35 | 23 | 3.46 | 2034 | 88.89 | evet |
| 87 | classic-087 | Usta | 7 | 2 | 23 | 25 | 31 | 20 | 5.09 | 4992 | 90.04 | evet |
| 88 | classic-088 | Usta | 7 | 2 | 23 | 25 | 31 | 20 | 6.17 | 3700 | 90.9 | evet |
| 89 | classic-089 | Usta | 8 | 2 | 23 | 25 | 31 | 20 | 5.87 | 5335 | 91.88 | evet |
| 90 | classic-090 | Usta | 8 | 2 | 26 | 29 | 35 | 22 | 3.88 | 5002 | 92.62 | evet |
| 91 | classic-091 | Usta | 8 | 2 | 25 | 28 | 34 | 22 | 4.48 | 6247 | 93.79 | evet |
| 92 | classic-092 | Usta | 8 | 2 | 26 | 29 | 35 | 24 | 4.23 | 4981 | 95.31 | evet |
| 93 | classic-093 | Usta | 8 | 2 | 26 | 29 | 35 | 23 | 4.73 | 5262 | 95.54 | evet |
| 94 | classic-094 | Usta | 8 | 2 | 25 | 28 | 34 | 23 | 6 | 4367 | 96.28 | evet |
| 95 | classic-095 | Usta | 8 | 2 | 26 | 29 | 35 | 23 | 5.04 | 8847 | 98.41 | evet |
| 96 | classic-096 | Usta | 8 | 2 | 26 | 29 | 35 | 24 | 4.54 | 9008 | 98.49 | evet |
| 97 | classic-097 | Usta | 8 | 2 | 27 | 30 | 36 | 23 | 5.59 | 7504 | 99.8 | evet |
| 98 | classic-098 | Usta | 8 | 2 | 28 | 31 | 38 | 24 | 4.43 | 8936 | 100.24 | evet |
| 99 | classic-099 | Usta | 8 | 2 | 27 | 30 | 36 | 23 | 6 | 9795 | 101.77 | evet |
| 100 | classic-100 | Usta | 8 | 2 | 27 | 30 | 36 | 24 | 5.15 | 11538 | 101.78 | evet |
