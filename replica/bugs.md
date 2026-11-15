# Hatalar

## Düzeltilenler

### BUG-001 Ekle düğmesine aynı anda iki dokunuş iki kayıt oluşturuyor
- Önem: S3
- Adımlar: gün ekranında metin yaz, Ekle'ye aynı kare içinde iki kez dokun.
- Beklenen: tek kayıt. Olan: aynı metinle iki kayıt.
- Kanıt: `e2e/flows.mjs` F01-E4 başarısızdı ("çift kayıt oluştu").
- Düzeltme: güncel metin ref'te tutuluyor ve ilk gönderimde hemen temizleniyor (`src/screens/DayView.tsx`). F01-E4 artık geçiyor.

### BUG-002 Ayarlardaki açma-kapama anahtarının erişilebilir adı yok
- Önem: S3
- Adımlar: Ayarlar ekranında ekran okuyucuyla "Şifre ile kilitle" anahtarına gel.
- Beklenen: anahtar adını okur. Olan: adsız öğe.
- Kanıt: A11Y-1 "ayarlar: 1 adsız öğe".
- Düzeltme: anahtara satırın etiketi verildi (`src/ui.tsx`). A11Y-1 geçiyor.

### BUG-003 Çok büyük yazıda bugünün tarih rozeti rakamı kırpıyor
- Önem: S4
- Kanıt: `replica/clone-screens/24-hafta-koyu-buyuk.png` (ilk çekim).
- Düzeltme: rozet boyutu yazı ölçeğiyle büyüyor (`src/screens/WeekScreen.tsx`).

## Açık

Açık S1 veya S2 yok.

## Kontrol edilecekler (yeniden üretilmedi, telefonda denenmeli)

- Hatırlatıcı bildirimi gerçekten geliyor mu; telefon yeniden başlatılınca kalıyor mu.
- Klavye açıkken not ve hafta notu ekranlarında imleç klavyenin altında kalıyor mu.
- Parmakla sayfa çevirme akıcı mı; gün hücresine dokunmayla karışıyor mu.
- Yedek dosyası paylaşma ve dosya seçiciyle geri yükleme.
- PDF çıktısının görünümü.
- Parmak izi ile açma.
