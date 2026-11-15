# Recon map: Weekly Planner - Diary, Notes (Android)

Scope: Haftalık sayfa düzeni, gün satırlarına kayıt yazma, notlar, takvimle tarihe atlama, tekrarlayan kayıtlar, hatırlatıcılar, görev işareti, arama, tema, yedekleme. Tamamen çevrimdışı, hesapsız.
For: Kullanıcının kendi Android uygulaması (APK). Satış kararı sonra verilecek.
Date: 2026-11-16

> Güven notu: Mağaza ekran görüntüleri okunamadı (alt metin yok, Play sayfası
> kısaltılmış geldi). Ekran envanteri mağaza açıklaması, sürüm notları, SSS ve
> kullanıcı yorumlarından çıkarıldı. "tahmin" yazan satırlar, kullanıcı
> uygulamayı kendi telefonunda açıp doğrulayana kadar tahmindir.

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | Google Play listesi | https://play.google.com/store/apps/details?id=com.weeklyplannerapp.weekplan | Sayfa kısaltılmış geldi; yalnızca ad doğrulandı |
| 2 | App Store listesi (aynı ürün, iOS) | https://apps.apple.com/us/app/week-planner-to-do-list-diary/id1187285712 | Açıklama, PRO özellik listesi, IAP fiyatları, sürüm geçmişi, yorumlar |
| 3 | AppGoblin izleme sayfası | https://appgoblin.info/apps/com.weeklyplannerapp.weekplan | 6.8M kurulum, 53K oy, 4.4★, reklamsız, ilk yayın 2018-01-19 |
| 4 | Ürün sitesi | http://weekplan.pro | Konumlandırma: sade, kâğıt ajanda hissi, 11 tasarım, biyometrik giriş |
| 5 | SSS | https://weekplan.pro/faq/ | Arayüz ipuçları: çark = Ayarlar, takvim ve ev düğmeleri, Tekrarla menüsü |

Kullanım şartları: Sitede kullanım şartı veya rakip ürün yasağı bulunamadı; yalnızca "All rights reserved". Kullanıcının kendi hesabı yok (uygulama hesapsız).

## Core loop

Haftayı kâğıt ajanda gibi tek bakışta gör, bir güne dokunup hemen yaz, sayfayı çevirip diğer haftaya geç.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Hafta sayfası | açılış ekranı | 7 gün + not alanı tek sayfada; ana çalışma yüzeyi | üst çubuk (çark, Ay-Yıl kutusu, takvim, ev), gün blokları, satırlar | boş hafta, dolu, bugün vurgulu, geçmiş hafta |
| S02 | Satır düzenleme | S01'de bir gün satırına dokun | Kayıt yaz, düzelt, sil | satır içi metin alanı, klavye | boş satır, dolu, çok uzun metin (tahmin) |
| S03 | Metin seçim menüsü | S02'de metni seç | Kes, Kopyala, Tekrarla | bağlam menüsü | — |
| S04 | Tekrar seçimi | S03 → Tekrarla | Günlük, Haftalık, Aylık, Yıllık | seçenek listesi | — |
| S05 | Tarih seçici | S01 takvim düğmesi veya Ay-Yıl kutusu | Tarihe / aya atla | ay ızgarası, ay-yıl seçimi | bugün işaretli, kayıtlı günler işaretli (tahmin) |
| S06 | Notlar | S01'den tek dokunuş | Tarihe bağlı olmayan serbest notlar | not listesi, not düzenleyici | boş, dolu |
| S07 | Listeler | Notlar içinden (v2.1) | Madde işaretli / numaralı listeler | liste düzenleyici | boş, dolu |
| S08 | Bugün | S01'den (v2.0) | Bugünün kayıtları, sıralama, işaretleme | görev satırı + onay kutusu, sıralama | boş gün, dolu, hepsi tamam |
| S09 | Ay görünümü | görünüm değiştirici (v2.2) | Ayı tek ekranda gör | ay ızgarası, gün özeti | boş, dolu |
| S10 | Arama | üst çubuk / ayarlar (tahmin) | Tüm kayıtlarda metin ara | arama kutusu, sonuç listesi | boş sorgu, sonuç yok, sonuçlar |
| S11 | Ayarlar (Properties) | S01 sol üst çark | Tüm ayarların girişi | ayar listesi | — |
| S12 | Tekrarlayan kayıtlar | S11 → Recurring Events | Tekrarları listele, sola kaydırıp sil | liste, kaydır-sil | boş, dolu |
| S13 | Yedekleme ve eşitleme | S11 → Backup and Sync | Yedekle / geri yükle | Yedekle, Eşitle düğmeleri | başarı, hata, yedek yok |
| S14 | Tasarım seçimi | S11 (tahmin) | Sayfa tasarımı / tema seç | tasarım küçük resimleri | seçili, kilitli (PRO) |
| S15 | Yazı tipi ve boyutu | S11 → FontSize | Yazı tipi, boyut | seçenek listesi | — |
| S16 | Şifre kilidi | S11 (tahmin) + açılış | PIN / biyometrik giriş | PIN tuş takımı | PIN kur, PIN gir, yanlış PIN |
| S17 | Dışa aktarma | S11 (tahmin) | PDF yazdır, CSV dışa aktar | tarih aralığı, düzen seçenekleri | — |
| S18 | Hatırlatıcı ayarı | S02 / S08 kayıt üzerinden (tahmin) | Kayda saatli bildirim | saat seçici | izin yok, kurulu |
| S19 | Haftanın ilk günü / görünüm modu | S11 | Pazartesi/Pazar başlangıcı, görünüm | seçenek listesi | — |

## Flows

```
F01 Bir güne kayıt yaz
    S01 -> S02 (güne dokun, yaz, klavyeyi kapat)
    happy path clicks: 1 dokunuş + yazı
    edge: çok uzun metin, satır dolu, emoji, uygulama yazarken kapanırsa kayıp olmamalı

F02 Başka haftaya geç ve bugüne dön
    S01 (kaydır / sayfa çevir) -> S01 ... -> ev düğmesi -> S01 (bugün)
    happy path clicks: 1 kaydırma, 1 dokunuş
    edge: yıl sınırı, 53 haftalı yıl, haftanın ilk günü değişince

F03 Tarihe atla
    S01 -> S05 -> S01
    happy path clicks: 2
    edge: çok uzak tarih, ay sonu

F04 Kaydı tekrarlayan yap
    S02 -> S03 -> S04 -> S01
    happy path clicks: 3
    edge: ayın 31'i aylık tekrar, 29 Şubat yıllık tekrar

F05 Tekrarı sil
    S11 -> S12 (sola kaydır)
    happy path clicks: 3

F06 Görevi tamamla
    S08 (onay kutusu) veya S01
    happy path clicks: 1

F07 Hatırlatıcı kur
    S02/S08 -> S18 -> bildirim
    edge: bildirim izni reddedildi, cihaz yeniden başladı, geçmiş saat

F08 Not / liste yaz
    S01 -> S06 -> (S07)
    happy path clicks: 2

F09 Kayıt ara
    S10 -> sonuç -> S01 (o hafta)
    edge: sonuç yok, Türkçe karakter / büyük-küçük harf

F10 Yedekle ve geri yükle
    S11 -> S13
    edge: bozuk yedek dosyası, eski sürüm yedeği

F11 Tasarım değiştir
    S11 -> S14 -> S01

F12 PIN ile kilitle
    S11 -> S16 ; açılışta S16 -> S01
    edge: PIN unutuldu
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| Üst çubuk | hafta, ay, notlar | — | S01, S06, S08, S09 |
| Gün bloğu | hafta içi, hafta sonu, bugün | boş, dolu | S01 |
| Kayıt satırı | düz, görev (onay kutulu), tekrarlı, hatırlatıcılı | boş, düzenleniyor, tamamlandı | S01, S02, S08 |
| Sayfa çevirme geçişi | ileri, geri | sürükleniyor, tamamlandı | S01 |
| Ay ızgarası | seçici, tam görünüm | bugün, seçili, kayıtlı gün | S05, S09 |
| Bağlam menüsü | Kes, Kopyala, Yapıştır, Tekrarla | — | S03 |
| Seçenek listesi | tek seçim | seçili | S04, S15, S19 |
| Ayar satırı | gezinme, anahtar | — | S11 |
| Kaydır-sil satırı | — | normal, kaydırılmış | S12 |
| PIN tuş takımı | kur, gir | hata | S16 |
| Tasarım kartı | — | seçili, kilitli | S14 |
| Arama kutusu + sonuç satırı | — | boş, sonuç yok | S10 |
| Bildirim | hatırlatıcı | — | sistem |

## Inferred data model

```
Entry     id, date, position, text, is_task, done, recurrence_id, reminder_at,
          created_at, updated_at
          evidence: S01/S02, v2.0 notu (görev işareti, hatırlatıcı), SSS
          confidence: medium

Recurrence id, text, rule (daily | weekly | monthly | yearly), start_date,
          end_date, exceptions
          evidence: SSS "Repeat" ve "Recurring Events" listesi
          confidence: high (kural türleri), guess (bitiş tarihi, istisnalar)

Note      id, title, body, kind (note | bulleted | numbered), updated_at
          evidence: mağaza açıklaması "Notes", v2.1 "Lists"
          confidence: medium

Settings  first_day_of_week, view_mode, design_id, font, font_size, theme
          (light | dark), pin_hash, language
          evidence: PRO özellik listesi, SSS FontSize, v2.3 açık/koyu mod
          confidence: high
```

Relationships: Recurrence 1-n Entry (üretilen günler), diğerleri bağımsız. Kullanıcı tablosu yok; veri cihazda.

## Feature matrix

See `features.csv`. Must: 10, should: 12, could: 5, skip: 5.

## Out of scope (cannot or should not be cloned)

- Ücretli tasarım paketleri (Gradients, Holiday, 3D Shapes, Textures, Art Lines): onların çizimleri. Kendi tasarımlarımız yapılır.
- "Planny" yapay zekâ asistanı ve yerleşik oyun: çekirdek döngü değil.
- iCloud eşitlemesi: Apple'a özgü. Android'de yerel dosya yedeği ile başlanır.
- Uygulamanın adı, simgesi, metinleri, ekran görüntüleri.
- Uygulama içi satın alma: ilk APK'da yok; satış kararı verilirse eklenir.

## Size

Screens 19, flows 12, entities 4. Hard parts: (1) kâğıt hissi veren sayfa çevirme ve her ekran boyutunda 7 günün sığması, (2) tekrarlayan kayıtların tarih hesabı, (3) cihaz yeniden başlasa da çalışan yerel hatırlatıcılar. Size: M (birkaç hafta); yalnızca must satırları S.
