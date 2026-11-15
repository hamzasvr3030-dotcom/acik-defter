# Test planı

Tarih: 2026-11-16. Yalnızca klon test edildi; orijinal uygulamaya hiçbir otomatik istek gönderilmedi.

Ortam sınırı: bağlı Android telefon veya emülatör yok. Otomatik testler iki katmanda:
- **Birim** (`npm test`, 26 test): tarih, tekrar, arama, yedek, CSV mantığı.
- **Uçtan uca** (`DIST=dist-web node e2e/flows.mjs`, 25 test): aynı kodun web önizlemesi, 390x844, sabit saat 16 Kasım 2026.

Web önizlemesinde çalışmayan ve bu yüzden **telefonda elle denenmesi gereken** parçalar "Elle" sütununda.

| Akış | Durum | Otomatik | Elle (telefonda) |
| --- | --- | --- | --- |
| F01 Kayıt yaz | geçti | H1 yaz ve gör, H2 düzenle ve sil, E1 boş girdi, E2 500 karakter ve taşma, E3 emoji ve Türkçe, E4 çift dokunuş, E5 yenileme | klavye açıkken yazı alanı görünür mü |
| F02 Hafta geçişi | geçti | H1 ileri, geri, bugüne dön; E1 yıl sınırı; E2 hızlı art arda dokunuş; E3 ilk gün Pazar | parmakla kaydırarak sayfa çevirme |
| F03 Tarihe atla | geçti | H1 başka aya git | |
| F04 Tekrar | geçti | H1 haftalık; E1 tek günden kaldır; birim: ayın 31'i, 29 Şubat | |
| F05 Tekrarı yönet | kısmen | H1 liste ve sıklık değiştirme | silme onay penceresi |
| F06 Görev | geçti | H1 çevir, işaretle, kaldır | |
| F07 Hatırlatıcı | denenmedi | yok (web'de bildirim yok) | izin isteme, bildirimin gelmesi, izin reddi, geçmiş saat, telefon yeniden başlatma |
| F08 Not ve liste | geçti | H1 not ve numaralı liste, E1 boş not silinir, H2 hafta notu | not silme onay penceresi |
| F09 Arama | geçti | H1 Türkçe harf, E1 sonuç yok ve sonuca git | |
| F10 Yedek | kısmen | birim: gidiş-dönüş, 10 bozuk dosya türü, geçersiz ayarlar | dosya paylaşma, dosya seçme, geri yükleme onayı, PDF, CSV |
| F11 Görünüm | geçti | H1 tasarım, tema, yazı boyutu kalıcı ve taşmasız | |
| F12 Kilit | kısmen | H1 kur, kilitle, yanlış şifre, doğru şifre; E1 uyuşmayan onay | parmak izi, arka plandan dönünce kilit |
| Erişilebilirlik | geçti | A11Y-1 her etkileşimli öğenin adı var; kontrast 87 çift AA | TalkBack ile dolaşma |

Geçerli olmayan durumlar: iki sekme, ikinci kullanıcı, oturum süresi, yavaş ağ, ödeme (uygulama hesapsız ve çevrimdışı).

Her testte: konsol hatası varsa test başarısız sayılır.
