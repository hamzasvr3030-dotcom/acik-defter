# Kullanıcıların şikâyetleri ve düzeltme planı

Örneklem: **449 yorum**, Apple'ın herkese açık yorum akışından (ABD, İngiltere ve Türkiye mağazaları, en yeni 150'şer yorum, 2022-06 ile 2026-11 arası). Ayrıntılar ve tüm alıntılar: `replica/feedback.md`, ham veri: `replica/reviews.csv`.

Sınırlar:
- Hepsi **iOS** yorumları. Google Play yorumları okunamadı (sayfa kısaltılmış geldi). Android kullanıcılarının şikâyetleri farklı olabilir.
- `reviews.py` üç mağaza bölgesini üç kaynak sayıyor; gerçekte tek mağaza. "3 kaynak" ifadesini bu yüzden "3 bölge" olarak okuyun.
- Rusça yorumların çoğu ABD mağazasında; temalara Rusça kalıplar da eklendi.

## 1. Neyden nefret ediyorlar

| # | sorun | yorum | ort. puan |
| --- | --- | --- | --- |
| 1 | 2026 güncellemesiyle gelen ödeme duvarı: ücretsiz sürümde 1-2 haftadan ileriye yazılamıyor, eski kayıtlar bulanık ve "salt okunur" | 123 (%27) | 1,9 |
| 2 | "Ömür boyu" PRO alanlardan yeni Premium için tekrar ücret isteniyor | 21 | 2,0 |
| 3 | Cihazlar arası eşitleme çalışmıyor veya elle yedekle/geri yükle gerektiriyor | 25 | 2,6 |
| 4 | Destekten yanıt gelmiyor | 21 | 2,0 |
| 5 | Tekrarlayan kayıt olan günlerde yeni kayıt eklenemiyor veya tekrara karışıyor | 18 | 2,3 |
| 6 | Güncelleme veya telefon değişiminde kayıtların silinmesi | 14 | 1,6 |

Örnek alıntılar (birebir, bağlantılı):
- "My scheduled items cannot be seen past 2 weeks unless you pay!" — https://itunes.apple.com/us/review?id=1187285712&type=Purple%20Software#review-14351592010 (2026-07-26, 1★)
- "I can no longer do anything on days that have recurring events." — https://itunes.apple.com/us/review?id=1187285712&type=Purple%20Software#review-14186367074 (1★)
- "Yazilanlar siliniyor" — https://itunes.apple.com/tr/review?id=1187285712&type=Purple%20Software#review-13886388829 (1★)

## 2. Ne istiyorlar

| # | istek | yorum |
| --- | --- | --- |
| 1 | Hatırlatıcı / alarm | 14 |
| 2 | Google veya cihaz takvimiyle bağlantı | 6 |
| 3 | Çalışan widget | 6 |
| 4 | Kayıtların saate göre dizilmesi | 4 (zayıf) |

- "Ayrıca bir hatırlatıcı olmaması çok kötü" — https://itunes.apple.com/tr/review?id=1187285712&type=Purple%20Software#review-9227673685 (2★)
- "It literally doesnt put events in timed order after your pick a time." — https://itunes.apple.com/us/review?id=1187285712&type=Purple%20Software#review-14214282188 (1★)

## 3. Çözülmemiş iş

Yıllardır ücretsiz kullananlar, uygulamayı **günlük / sağlık kaydı** olarak tutanlar ("I used this for years as a health tracker… was told to buy premium"). Bu kişiler için asıl iş planlamak değil, geçmiş kayıtlarına her zaman erişebilmek. Ödeme duvarı tam bu işi kilitledi.

## Düzeltme planı

| # | ne yapıldı / yapılacak | boyut | durum | kanıt |
| --- | --- | --- | --- | --- |
| 1 | Hiçbir tarih, özellik veya geçmiş kayıt kilitli değil; abonelik ve reklam yok | S | yapıldı | tema 1, 2 (144 yorum) |
| 2 | Verinin kendine ait olduğu: tek dokunuşla yedek dosyası, CSV, PDF; ayarlarda "son yedek: N gün önce" | S | yapıldı | tema 3, 6 (39 yorum) |
| 3 | Yedek içe aktarılırken doğrulama; bozuk dosya mevcut veriyi silmez; okunamayan veri üzerine yazılmaz | S | yapıldı | tema 6 |
| 4 | Tekrarlayan kayıtlar günün diğer kayıtlarını engellemez; tek günden kaldırma ayrı | S | yapıldı, testli (F04-E1) | tema 5 (18 yorum) |
| 5 | Hatırlatıcı (tek kayıtlarda) | M | yapıldı, telefonda denenmedi | istek 1 (14 yorum) |
| 6 | "14:30 Toplantı" gibi saatle başlayan kayıtlar gün içinde saat sırasına dizilir (kapatılabilir) | S | yapıldı, testli | istek 4 (4 yorum, zayıf) |
| 7 | Widget | M | yapılmadı | istek 3 |
| 8 | Cihaz takviminden içe aktarma | M | yapılmadı | istek 2 |

Destek şikâyeti (tema 4) ürünle değil süreçle çözülür: mağaza sayfasında çalışan bir e-posta adresi ve yanıt süresi sözü.

## Konumlandırma

1. **Önerilen:** Planlayıcısı birden kilitlenenler için: *Hafta Defteri her tarihe, her özelliğe ve geçmişteki her kayda ücretsiz erişim verir; verin telefonunda ve her an dışa aktarılabilir.* Kanıt: ödeme duvarı + ömür boyu ihlali, 144 yorum.
2. Kayıtlarını kaybetmekten korkanlar için: *Veri hiç sunucuya gitmez, tek dokunuşla yedeklenir.* Kanıt: veri kaybı + eşitleme, 39 yorum.
3. Hatırlatıcı isteyen kâğıt ajanda severler için: *Kâğıt ajanda düzeni, saatli hatırlatıcıyla.* Kanıt: 14 yorum (zayıf).

Orijinalin adı uygulama adında, mağaza metninde veya reklamlarda kullanılmayacak. Yorum sahiplerinin sözleri tanıtımda kullanılmayacak.
