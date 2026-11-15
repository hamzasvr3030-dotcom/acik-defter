# Bileşen özellikleri

Platform React Native olduğu için `tokens.css` ve Tailwind eşlemesi yok; `src/theme.ts` belirteçleri `tokens.json` dosyasından okur. Bileşenlerde ham renk kullanılmaz. İkonlar: Ionicons (MIT). Yazı tipi: sistem yazı tipi, serif ve eş aralıklı seçenekleriyle. Tüm metinler yeniden yazıldı.

Ölçüm notu: orijinalin ekran görüntüleri okunamadı. Sistem, kâğıt ajanda düzeninin genel kalıbından kuruldu (iki sütun, satır çizgileri, üstte ay-yıl); renkler ve ölçüler bize ait.

```
TopBar
  variants  hafta (çark, ay-yıl, arama, takvim, ev), alt ekran (geri, başlık, eylem)
  tokens    bg bg, text text, ikon text-muted, yükseklik 52
  a11y      her ikon düğmesinde accessibilityLabel, dokunma alanı en az 44
  used on   tümü

DayBlock
  variants  hafta içi, hafta sonu (gün adı accent), bugün (accent dolgulu tarih rozeti)
  states    boş (yalnız çizgiler), dolu, taşan (kendi içinde kayar)
  tokens    başlık xs/600 text-muted, tarih lg, alt çizgi border
  used on   S01

EntryRow
  variants  düz, görev (onay kutusu), tekrarlı (tekrar ikonu), hatırlatıcılı (zil + saat)
  states    varsayılan, düzenleniyor (accent alt çizgi), tamamlandı (üstü çizili, text-muted)
  tokens    metin base, satır yüksekliği 30, alt çizgi border
  a11y      onay kutusu checkbox rolü ve durumu
  used on   S01, S02, S08

ActionSheet
  içerik    Görev yap, Tekrarla, Hatırlatıcı, Kopyala, Kes, Yapıştır, Yarına taşı, Sil
  tokens    bg raised, radius lg (üst), örtü %40 siyah
  used on   S03, S04, S18

MonthGrid
  variants  seçici (S05), tam görünüm (S09)
  states    bugün (accent halka), seçili (accent dolgu), kayıtlı gün (nokta), ay dışı (text-muted)
  used on   S05, S09

Button
  variants  primary (accent / on-accent), secondary (surface / text), danger
  sizes     md 44
  states    varsayılan, basılı (opaklık .7), devre dışı (opaklık .4)

SettingRow
  variants  gezinme (ok), anahtar (Switch), değer (sağda seçili değer)
  tokens    yükseklik 52, ayırıcı border

OptionList    tek seçim, seçili satırda accent onay işareti
SwipeRow      sola kaydır, danger zeminli Sil; ek olarak görünür Sil düğmesi (erişilebilirlik)
PinPad        4 hane, noktalar, yanlışta titreşim ve danger renk
DesignCard    tasarımın bg + accent örneği, seçilide accent çerçeve
SearchBox     border-input çerçeve, temizle düğmesi; durumlar: boş sorgu, sonuç yok, sonuçlar
EmptyState    ikon + bir satır açıklama + (varsa) eylem düğmesi
```
