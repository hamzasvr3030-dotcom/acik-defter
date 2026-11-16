# Marka: Açık Defter

## Ad

Konum (`replica/fixes.md`): hiçbir tarih, özellik veya eski kayıt kilitli değil; veri telefonda.

Adaylardan elenenler:
- **Hafta Defteri** (çalışma adı): orijinalin Türkçe mağaza adı "Hafta planı – Günlük, Ajanda, Takvim". Anlam ve görünüş olarak fazla yakın.
- **Yedigün**: tanınmış bir içecek markası.
- **Haftalık**: App Store'da aynı adla bir uygulama var; ayrıca salt tanımlayıcı.

Seçilen: **Açık Defter**. Açılmış bir defter, kilitsiz bir defter. Orijinalin adına ses, yazılış veya anlam olarak benzemiyor.

| kontrol | sonuç |
| --- | --- |
| Web araması "Açık Defter" + uygulama/ajanda | 2026-11-16: aynı adlı uygulama çıkmadı (kaynaklar: tamindir.com, apps.apple.com sonuçları) |
| Google Play'de tam ad araması | **yapılacak** |
| TÜRKPATENT (sınıf 9 ve 42) | **yapılacak**: https://www.turkpatent.gov.tr |
| EUIPO / TMview | **yapılacak** |
| WIPO Global Brand Database | **yapılacak** |
| Alan adı (acikdefter.com, .app) | **yapılacak** |
| Sosyal medya kullanıcı adları | **yapılacak** |

Bunlar ön tarama; adı satış için kullanmadan önce bir marka vekili tam arama yapmalı.

## Paket kimliği

`com.acikdefter.app`. Play Store'a yüklendikten sonra değiştirilemez.

## Renkler

Orijinalin renkleri ölçülemedi (ekran görüntüleri okunamadı), bu yüzden `brand.json` içinde renk listesi boş. Varsayılan tasarım "Kum": kâğıt rengi zemin `#FBF7EF`, kiremit vurgu `#B4472E`, mürekkep `#23201A`. Altı tasarımın tamamı `replica/design/tokens.json` içinde; 87 renk çifti WCAG AA'yı geçiyor.

## İkon

Açılmış iki sayfalı defter, sağ sayfanın köşesi kalkık (sayfa çevirme), sayfalarda yazı çizgileri. Kiremit zemin üzerinde kâğıt rengi sayfalar. Kaynak: `brand-src/icon.mjs`, çıktılar `assets/`. Android uyarlanabilir ikon, tek renkli temalı ikon ve bildirim simgesi dahil. Kilit, takvim ızgarası veya orijinalin şekillerinden hiçbiri kullanılmadı.

## Ses

Üç kelime: **sade** (kısa değil soğuk değil), **dürüst** (ne yapıp ne yapmadığını söyler, abartmaz), **sakin** (uyarılar paniğe değil çözüme çağırır).

| yap | yapma |
| --- | --- |
| "Bu gün için kayıt yok. Yukarıya yazıp ekleyin." | "Hiç planın yok mu?! 😱" |
| "Şifre yanlış. Tekrar deneyin." | "Hata! Erişim reddedildi." |
| "Mevcut verileriniz değişmedi." | "İşlem başarısız." |
| "Şifreyi unutursanız kurtarma yolu yoktur." | (riski gizlemek) |
| "Tüm özellikler ücretsiz." | "Premium'a geç!" |

## Tarama

`python sweep.py . --config replica/brand.json` → **temiz** (2026-11-16).
