# Üçüncü taraf lisansları / Third-party notices

Uygulamayla birlikte dağıtılan üçüncü taraf bileşenler aşağıda. Geliştirme araçları
(Vite, TypeScript, Vitest, Capacitor CLI ve `@types/*`) yalnızca derlemede kullanılır,
uygulama paketine girmez; lisansları kendi paketlerinde.

| Bileşen | Sürüm | Lisans | Kaynak |
|---|---|---|---|
| Nunito yazı tipi | google/fonts `ofl/nunito` | SIL Open Font License 1.1 | https://github.com/google/fonts/tree/main/ofl/nunito |
| React, React DOM, scheduler | 19.2.7 / 0.27.0 | MIT | https://github.com/facebook/react |
| lucide-react | 0.562.0 | ISC | https://github.com/lucide-icons/lucide |
| @capacitor/core, @capacitor/android | 8.4.1 | MIT | https://github.com/ionic-team/capacitor |
| AndroidX (appcompat, coordinatorlayout, core-splashscreen) | `android/variables.gradle` | Apache 2.0 | https://developer.android.com/jetpack/androidx |
| Gradle Wrapper (`android/gradle/wrapper/gradle-wrapper.jar`, `gradlew`) | 8.14.3 | Apache 2.0 | https://github.com/gradle/gradle |

## Nunito

Copyright 2014 The Nunito Project Authors (https://github.com/googlefonts/nunito).
Tasarım: Vernon Adams, Cyreal, Jacques Le Bailly. Ayrılmış yazı tipi adı (Reserved Font Name) yok.
Uygulamadaki dosya (`src/assets/fonts/nunito-latin-wght.woff`) resmi dosyanın Latin alt kümesidir;
glif çizimleri değiştirilmedi. Lisansın tam metni: [src/assets/fonts/Nunito-OFL.txt](src/assets/fonts/Nunito-OFL.txt).

## React, React DOM ve scheduler (MIT)

`scheduler`, React DOM'un bağımlılığıdır ve aynı lisans metnini taşır.

```
MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## lucide-react (ISC)

```
ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2023 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2025.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The MIT License (MIT) (for portions derived from Feather)

Copyright (c) 2013-2023 Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Capacitor (MIT)

```
MIT License

Copyright (c) 2017-present Drifty Co.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Gradle Wrapper

`android/gradle/wrapper/gradle-wrapper.jar`, `android/gradlew` ve `android/gradlew.bat` Gradle
projesine aittir; Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0). Capacitor'ın
Android şablonuyla gelir.

## Capacitor Android şablonu

`android/` altındaki Gradle dosyaları ve `MainActivity.java`, Capacitor'ın Android şablonundan
türetilmiştir (MIT, yukarıdaki Capacitor lisansı).

## AndroidX

Android projesi Gradle üzerinden AndroidX kitaplıklarını kullanır (Apache License 2.0,
https://www.apache.org/licenses/LICENSE-2.0). Bu kitaplıklar depoda değil, derleme sırasında
Google Maven deposundan indirilir.
