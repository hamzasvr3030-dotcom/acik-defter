# Build log

Tarih: 2026-11-16. Görüntüler `replica/clone-screens/` içinde, web önizlemesinden (390x844) alındı; Android cihazda veya emülatörde çalıştırılmadı.

| ID | ekran | durum | not |
| --- | --- | --- | --- |
| S01 | Hafta sayfası | done | 7 gün + hafta notu, iki sütun. Sığmayan kayıtlar "+N daha". |
| S02 | Kayıt yazma | done | Satır içi yerine gün ekranı: yazı alanı üstte, klavye altında kalmaz. |
| S03 | Seçenek menüsü | done | Düzenle, görev, tekrarla, hatırlatıcı, taşı, kopyala, kes, sil. |
| S04 | Tekrar seçimi | done | Her gün, hafta, ay, yıl. |
| S05 | Tarih seçici | done | Ay ızgarası, kayıtlı günlerde nokta. |
| S06 | Notlar | done | |
| S07 | Listeler | done | Madde işaretli ve numaralı; önizleme altta. |
| S08 | Bugün | done | Üç sıralama, görev sayacı. |
| S09 | Ay görünümü | done | |
| S10 | Arama | done | Türkçe harf duyarsız; kayıt, tekrar, not, hafta notu. |
| S11 | Ayarlar | done | |
| S12 | Tekrarlayan kayıtlar | done | Kaydır-sil yerine görünür sil düğmesi; sıklık değiştirilebilir. |
| S13 | Yedekleme | done | Paylaşılabilir JSON dosyası; içe aktarmada doğrulama. |
| S14 | Tasarım seçimi | done | 6 özgün tasarım, her biri açık ve koyu. |
| S15 | Yazı tipi ve boyutu | done | 3 yazı tipi, 4 boyut. |
| S16 | Şifre kilidi | done | 4 haneli PIN + isteğe bağlı parmak izi. Biyometri cihazda denenmedi. |
| S17 | Dışa aktarma | done | Hafta ve ay PDF, tüm kayıtlar CSV. Web önizlemesinde denenemedi. |
| S18 | Hatırlatıcı | partial | Yalnızca tek kayıtlarda. Tekrarlayan kayıtlarda yok. Cihazda denenmedi. |
| S19 | İlk gün / görünüm | done | Pazartesi, Pazar, Cumartesi. |

Beklenenden zor çıkanlar:
- Satır içi düzenleme klavyenin altında kalma riski taşıyordu; gün ekranına çevrildi. Orijinaldeki "sayfaya doğrudan yaz" hissinden bir dokunuş uzak.
- Tekrarlayan kayıtlara hatırlatıcı, her tekrar için ayrı bildirim planlamayı gerektiriyor; bu sürüme alınmadı.

Yapılmayanlar: ana ekran widget'ı, cihaz takviminden içe aktarma.
