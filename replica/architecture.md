# Architecture: haftalık planlayıcı klonu (Android)

Kaynak: `replica/recon.md`, `replica/features.csv`. Tarih: 2026-11-16.

## Stack

| layer | choice | why |
| --- | --- | --- |
| uygulama | Expo (React Native) + TypeScript | Paketin mobil varsayılanı; tek kod tabanı, Android APK üretir |
| derleme | `expo prebuild` + yerel Gradle `assembleRelease` | Bilgisayarda JDK 17 ve Android SDK 36 kurulu; Expo hesabı gerekmez |
| gezinme | Uygulama içi ekran yığını (kendi yazdığımız) + `BackHandler` | 19 ekran için yeterli; daha az yerel bağımlılık, daha az derleme riski |
| veri | Tek JSON belge, `AsyncStorage` içinde, bellekte tutulur | Bir kişinin ajandası küçük veridir; SQL, sunucu ve taşıma gerektirmez |
| durum | React context + reducer | Ek kütüphane yok |
| hatırlatıcı | `expo-notifications` yerel bildirimleri | Sunucu yok; bildirimi işletim sistemi saklar |
| kilit | PIN (tuzlu SHA-256, `expo-crypto`) + `expo-local-authentication` | Hesapsız cihaz kilidi |
| yedek | `expo-file-system` + `expo-sharing` + `expo-document-picker` | JSON dosyası dışa ve içe aktarılır |
| dışa aktarım | `expo-print` (PDF), CSV metni paylaşımı | |
| stil | `replica/design/tokens.json` dosyasından üretilen tema nesnesi | Bileşenlerde ham renk veya piksel yok |
| test | Jest (tarih, tekrar, arama, yedek mantığı) | Emülatör ve bağlı cihaz yok; mantık birim testle doğrulanır |

Sunucu, veritabanı, kimlik doğrulama, ödeme, e-posta ve barındırma yok: uygulama tamamen çevrimdışı ve hesapsız. Bu yüzden `schema.sql` yerine aşağıdaki belge şeması var.

## Veri şeması (cihazda, `planner:v1` anahtarı)

```ts
type ISODate = string;            // "2026-11-16", yerel takvim günü, saat dilimi yok

interface Entry {
  id: string;
  date: ISODate;
  order: number;                  // gün içindeki sıra
  text: string;
  isTask: boolean;
  done: boolean;
  reminderAt: string | null;      // "HH:mm", o günün yerel saati
  notificationId: string | null;
  createdAt: number; updatedAt: number;
}

interface Recurrence {
  id: string;
  text: string;
  rule: 'daily' | 'weekly' | 'monthly' | 'yearly';
  startDate: ISODate;
  isTask: boolean;
  skipped: ISODate[];             // o gün için silinen tekrarlar
  doneDates: ISODate[];           // o gün için tamamlananlar
}

interface Note {
  id: string; title: string; body: string;
  kind: 'note' | 'bulleted' | 'numbered';
  updatedAt: number;
}

interface Settings {
  firstDayOfWeek: 0 | 1 | 6;      // Pazar, Pazartesi, Cumartesi
  theme: 'system' | 'light' | 'dark';
  designId: string;
  fontId: string; fontScale: number;
  pinHash: string | null; pinSalt: string | null; biometric: boolean;
}

interface Store { version: 1; entries: Entry[]; recurrences: Recurrence[]; notes: Note[]; settings: Settings; }
```

Kurallar:
- Günler metin olarak saklanır (`YYYY-MM-DD`), zaman damgası olarak değil. Saat dilimi veya yaz saati değişimi bir kaydı başka güne kaydıramaz.
- Tekrarlar saklanmaz, okunurken hesaplanır: bir gün için `entries` + o güne denk gelen `recurrences`.
- Aylık tekrar ayın 31'inde başladıysa kısa aylarda ayın son gününe düşer. 29 Şubat yıllık tekrarı artık olmayan yıllarda 28 Şubat'a düşer.
- Her yazma 300 ms gecikmeyle diske gider; uygulama arka plana geçerken hemen yazılır.

## "API": veri katmanı işlevleri (akış başına)

| işlev | ne yapar | akış |
| --- | --- | --- |
| `itemsForDate(store, date)` | Günün kayıtları + tekrarları, sıralı | F01, F06 |
| `addEntry / updateEntry / deleteEntry / moveEntry` | Kayıt işlemleri | F01 |
| `weekDates(anchor, firstDay)` / `shiftWeek` | Haftanın 7 günü, hafta kaydırma | F02, F03 |
| `monthGrid(year, month, firstDay)` | Ay ızgarası | F03 |
| `makeRecurring(entryId, rule)` / `deleteRecurrence` / `skipOccurrence` | Tekrar yönetimi | F04, F05 |
| `toggleDone(item, date)` | Görev işareti (tekrarlar için gün bazında) | F06 |
| `setReminder(entryId, time)` | Yerel bildirim kur / iptal et | F07 |
| `saveNote / deleteNote` | Notlar ve listeler | F08 |
| `search(store, query)` | Türkçe harf duyarlı, büyük-küçük harf duyarsız arama | F09 |
| `exportBackup() / importBackup(json)` | Doğrulamalı yedek | F10 |
| `updateSettings` | Tema, tasarım, yazı, ilk gün | F11 |
| `setPin / checkPin` | Kilit | F12 |

Arka plan işi yok. Webhook yok. Üçüncü taraf API yok.

## Isıran kısımlar

- **Tarih hesabı:** tüm hesaplar yerel takvim günü üzerinden; `Date` yalnızca gün/ay/yıl bileşenleriyle kurulur. Yıl sınırı ve haftanın ilk günü değişimi test edilir.
- **Veri kaybı:** yazarken uygulama kapanırsa metin kaybolmamalı; her tuş vuruşu belleğe, gecikmeli olarak diske yazılır.
- **Hatırlatıcılar:** Android 13+ bildirim izni ister. İzin reddedilirse hatırlatıcı kurulmaz ve kullanıcıya söylenir. Geçmiş saat için bildirim kurulmaz.
- **Yedek içe aktarma:** bozuk veya yabancı dosya mevcut veriyi silmemeli; önce doğrula, sonra değiştir.
- **Arama:** Türkçe `İ/ı` büyük-küçük harf dönüşümü `toLocaleLowerCase('tr')` ile yapılır.
- **Küçük ekran:** 7 gün + notlar tek sayfaya sığmalı; iki sütunlu ajanda düzeni, günler esnek yükseklikte, taşan gün kendi içinde kayar.
- **PIN unutulursa:** kurtarma yok (hesap yok). Kullanıcı kilidi kurarken uyarılır.

## Build order

1. **Dikey dilim:** S01 hafta sayfası + S02 satır düzenleme + kalıcı kayıt. Depolama ve tarih mantığı kanıtlanır.
2. **Zorunlular:** sayfa çevirme, bugüne dön, S05 tarih seçici, S06 notlar, ilk gün ayarı, açık/koyu mod, S11 ayarlar.
3. **Önemliler:** tekrarlar (S03, S04, S12), görev işareti, S08 bugün, S18 hatırlatıcı, S10 arama, kes/kopyala/taşı, S15 yazı, S14 tasarım, S16 kilit, S13 yedek, S09 ay görünümü.
4. **İsteğe bağlılar:** S07 listeler, S17 PDF ve CSV.
5. **Girişimci düzeltmeleri:** `/replica-entrepreneur` çalıştıktan sonra.

Riskli üç kısım: yerel Gradle derlemesinin sürüm uyumu, sayfa çevirme hareketinin akıcılığı, hatırlatıcıların cihazda doğrulanamaması (bağlı telefon yok).
