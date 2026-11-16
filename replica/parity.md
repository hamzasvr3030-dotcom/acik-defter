# Eşlik raporu

Tarih: 2026-11-16

## Karar: gönderilebilir

Zorunlu 10 özelliğin 10'u tamam, özellik puanı 94,9, açık S1 veya S2 hata yok. `/replica-entrepreneur` düzeltmeleri eklendikten sonra hedef "orijinalden iyi".

## Bu puanın sınırları

- **Özellik listesi kısmen tahmin.** Liste, orijinalin mağaza açıklaması, sürüm notları ve SSS sayfasından çıkarıldı; uygulamanın kendisi elle gezilmedi. Orijinalde olup bu listede olmayan bir özellik puana yansımaz.
- **Yerleşim puanı yok.** Orijinalin ekran görüntüleri alınamadı (`replica/screens/` boş), bu yüzden `imgdiff.py` çalıştırılmadı.
- **Klon Android'de çalıştırılmadı.** "yes" yazan satırlar web önizlemesinde ve birim testlerinde doğrulandı; PDF, yedek paylaşımı, kilit ve hatırlatıcı gibi cihaza bağlı parçalar telefonda denenmedi.

## Davranış farkları

| akış | orijinal | klon | karar |
| --- | --- | --- | --- |
| F01 kayıt yazma | sayfada satıra doğrudan yazılıyor (SSS'den anlaşıldığı kadarıyla) | güne dokununca gün ekranı açılır, yazı alanı hazır gelir | koru: klavye metni kapatmaz; bir dokunuş fazla |
| F04 tekrar | metni seç, Tekrarla | kayıt seçenekleri, Tekrarla | koru |
| F05 tekrar silme | sola kaydır | görünür çöp kutusu + onay | koru: erişilebilir |
| F07 hatırlatıcı | var (ayrıntısı bilinmiyor) | yalnızca tek kayıtlarda | düzelt: tekrarlara da ekle |
| F10 yedek | bulut eşitleme | elle alınan yedek dosyası | koru: hesap ve sunucu yok; otomatik yedek eksik |
| PRO | tekrar, arama, kilit, PDF, ilk gün ücretli | hepsi açık | koru |

## Sıradaki beş iş

1. Telefonda elle test (`replica/test-plan.md`, "Elle" sütunu).
2. Tekrarlayan kayıtlara hatırlatıcı.
3. Orijinalin ekran görüntüleriyle yerleşim karşılaştırması.
4. Ana ekran widget'ı.
5. Cihaz takviminden içe aktarma.

---

## Parity: 94.9 / 100

features 94.9  (27 counted, must-haves 10 of 10 done)

## By area, weakest first
- widget                         0.0  (1 features)
- bildirim                      50.0  (1 features)
- takvim                        83.3  (3 features)
- hafta                        100.0  (4 features)
- kayıt                        100.0  (4 features)
- notlar                       100.0  (2 features)
- veri                         100.0  (2 features)
- ayarlar                      100.0  (2 features)
- görünüm                      100.0  (3 features)
- bugün                        100.0  (1 features)
- arama                        100.0  (1 features)
- güvenlik                     100.0  (1 features)
- dışa aktarım                 100.0  (2 features)

## Missing, in build order
- [should] bildirim: Hatırlatıcı bildirimi, partial  (tek kayıtlarda var; tekrarlayan kayıtlarda yok; gerçek telefonda denenmedi)
- [could] takvim: Cihaz takviminden içe aktarma, no  (yapılmadı)
- [could] widget: Ana ekran widget'ı, no  (yapılmadı)

## Left out on purpose (not scored)
- iCloud eşitleme: Apple'a özgü; Android'de yerel yedek kullanılacak
- Ücretli tasarım paketleri: onların çizimleri; kopyalanmaz
- Yapay zekâ asistanı: çekirdek döngü değil
- Yerleşik oyun: çekirdek döngü değil
- Uygulama içi satın alma ve PRO kilidi: ilk APK'da yok; satış kararı verilirse eklenir
