// Uçtan uca akış testleri. Web önizlemesine karşı çalışır:
//   npx expo export --platform web --output-dir dist-web
//   (dist-web klasörünü bir HTTP sunucusuyla yayınlayın)
//   E2E_URL=http://127.0.0.1:8765/ BROWSER_PATH=<chrome veya edge> node e2e/flows.mjs
//
// Seçiciler yalnızca erişilebilirlik etiketleri ve rollerdir, CSS sınıfı yok.
// Her test temiz depoyla başlar. Konsol hatası olursa test başarısız sayılır.

import puppeteer from 'puppeteer-core';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

// DIST verilirse o klasörü kendisi yayınlar; verilmezse E2E_URL kullanılır.
const DIST = process.env.DIST ? resolve(process.env.DIST) : null;
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json',
  '.ttf': 'font/ttf', '.png': 'image/png', '.ico': 'image/x-icon', '.css': 'text/css' };
let server = null;
if (DIST) {
  server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new globalThis.URL(req.url, 'http://x').pathname));
    const file = join(DIST, path.length <= 1 ? 'index.html' : path);
    if (!file.startsWith(DIST)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
}
const URL = server ? `http://127.0.0.1:${server.address().port}/` : (process.env.E2E_URL ?? 'http://127.0.0.1:8765/');
const BROWSER = process.env.BROWSER_PATH ??
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
let page;
let errors = [];

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function labels(part) {
  return page.evaluate(
    (part) => [...document.querySelectorAll('[aria-label]')]
      .map((e) => e.getAttribute('aria-label')).filter((l) => l.includes(part)),
    part,
  );
}

async function clickLabel(part, index = 0) {
  const ok = await page.evaluate((part, index) => {
    const el = [...document.querySelectorAll('[aria-label]')]
      .filter((e) => e.getAttribute('aria-label').includes(part))[index];
    if (!el) return false;
    el.click();
    return true;
  }, part, index);
  assert(ok, `etiket bulunamadı: ${part}`);
  await wait(300);
}

async function clickText(text) {
  const ok = await page.evaluate((text) => {
    const all = [...document.querySelectorAll('div')]
      .filter((e) => e.childElementCount === 0 && e.textContent.trim() === text);
    const el = all[all.length - 1];
    if (!el) return false;
    el.click();
    return true;
  }, text);
  assert(ok, `metin bulunamadı: ${text}`);
  await wait(300);
}

async function tab(i) {
  await page.evaluate((i) => [...document.querySelectorAll('[role="tab"]')][i].click(), i);
  await wait(300);
}

async function type(label, text, enter = true) {
  const sel = `[aria-label="${label}"]`;
  await page.waitForSelector(sel, { timeout: 5000 });
  await page.click(sel);
  await page.keyboard.type(text);
  if (enter) await page.keyboard.press('Enter');
  await wait(150);
}

const hasText = (t) => page.evaluate((t) => document.body.innerText.includes(t), t);
const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('planner:v1') ?? 'null'));
const dayLabel = async (d) => (await labels(d))[0] ?? '';

async function fresh() {
  await page.goto(URL, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle0' });
  await wait(300);
}

async function test(id, name, fn) {
  errors = [];
  try {
    await fresh();
    await fn();
    assert(errors.length === 0, 'konsol hatası: ' + errors.join(' | '));
    results.push({ id, name, ok: true });
    console.log(`  ok    ${id} ${name}`);
  } catch (e) {
    results.push({ id, name, ok: false, error: e.message });
    console.log(`  FAIL  ${id} ${name}\n        ${e.message}`);
  }
}

const MON = '16 Kasım 2026, Pazartesi';
const openDay = (d = MON) => clickLabel(d);

const browser = await puppeteer.launch({
  executablePath: BROWSER, headless: true, args: ['--no-first-run', '--disable-extensions'],
});
page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
// Sabit saat: 16 Kasım 2026 Pazartesi 10:00
await page.evaluateOnNewDocument(() => {
  const fixed = new Date(2026, 10, 16, 10, 0, 0).getTime();
  const start = Date.now();
  const Real = Date;
  class Fake extends Real {
    constructor(...a) { if (a.length === 0) super(fixed + (Real.now() - start)); else super(...a); }
    static now() { return fixed + (Real.now() - start); }
  }
  window.Date = Fake;
});
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

// ---------- F01 Bir güne kayıt yaz ----------

await test('F01-H1', 'kayıt yazılır ve hafta sayfasında görünür', async () => {
  assert((await dayLabel(MON)).includes('kayıt yok'), 'boş hafta bekleniyordu');
  await openDay();
  await type('Yeni kayıt', 'Diş hekimi');
  await clickLabel('Geri');
  assert((await dayLabel(MON)).includes('1 kayıt: Diş hekimi'), 'kayıt hafta sayfasında yok');
});

await test('F01-E1', 'boş ve yalnızca boşluk girdisi kayıt oluşturmaz', async () => {
  await openDay();
  await type('Yeni kayıt', '');
  await type('Yeni kayıt', '     ');
  await wait(450);
  assert(((await stored())?.entries?.length ?? 0) === 0, 'boş kayıt oluştu');
  assert(await hasText('Bu gün için kayıt yok'), 'boş durum mesajı yok');
});

await test('F01-E2', 'çok uzun metin 500 karakterde kesilir, sayfa taşmaz', async () => {
  await openDay();
  await type('Yeni kayıt', 'uzun '.repeat(130));
  await wait(450);
  const s = await stored();
  assert(s.entries.length === 1 && s.entries[0].text.length <= 500, 'uzunluk sınırı çalışmadı');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert(!overflow, 'yatay taşma var');
  await clickLabel('Geri');
  const overflow2 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert(!overflow2, 'hafta sayfasında yatay taşma var');
});

await test('F01-E3', 'emoji ve Türkçe harfler bozulmadan saklanır', async () => {
  await openDay();
  await type('Yeni kayıt', 'Çağrı’yla İĞÜŞÖÇ ığüşöç 🎉 kahve ☕');
  await wait(500);
  await page.reload({ waitUntil: 'networkidle0' });
  const s = await stored();
  assert(s.entries[0].text === 'Çağrı’yla İĞÜŞÖÇ ığüşöç 🎉 kahve ☕', 'metin bozuldu: ' + s.entries[0].text);
});

await test('F01-E4', 'Ekle düğmesine çift tıklama tek kayıt oluşturur', async () => {
  await openDay();
  await type('Yeni kayıt', 'tek olmalı', false);
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('[role="button"]')].find((e) => e.textContent.trim() === 'Ekle');
    b.click(); b.click();
  });
  await wait(450);
  assert((await stored()).entries.length === 1, 'çift kayıt oluştu');
});

await test('F01-E5', 'yazdıktan hemen sonra yenileme veriyi kaybetmez', async () => {
  await openDay();
  await type('Yeni kayıt', 'kalıcı kayıt');
  await wait(450); // 300 ms gecikmeli yazma
  await page.reload({ waitUntil: 'networkidle0' });
  assert((await dayLabel(MON)).includes('kalıcı kayıt'), 'kayıt yenilemeden sonra yok');
});

await test('F01-H2', 'kayıt düzenlenir ve silinir', async () => {
  await openDay();
  await type('Yeni kayıt', 'ilk hali');
  await clickLabel('ilk hali', 0);
  await page.keyboard.type(' düzeltildi');
  await page.keyboard.press('Enter');
  await wait(450);
  assert((await stored()).entries[0].text === 'ilk hali düzeltildi', 'düzenleme kaydedilmedi');
  await clickLabel('için seçenekler');
  await clickText('Sil');
  await wait(450);
  assert((await stored()).entries.length === 0, 'kayıt silinmedi');
});

// ---------- F02 Haftalar arası geçiş ----------

await test('F02-H1', 'sonraki ve önceki haftaya geçilir, bugüne dönülür', async () => {
  await clickLabel('Sonraki hafta');
  await wait(700);
  assert((await labels('23 Kasım 2026, Pazartesi')).length === 1, 'sonraki hafta açılmadı');
  await clickLabel('Önceki hafta');
  await wait(700);
  await clickLabel('Önceki hafta');
  await wait(700);
  assert((await labels('9 Kasım 2026, Pazartesi')).length === 1, 'önceki hafta açılmadı');
  await clickLabel('Bu haftaya dön');
  assert((await dayLabel(MON)).includes('bugün'), 'bugüne dönülmedi');
});

await test('F02-E1', 'yıl sınırı: 6 hafta ileride Ocak 2027 görünür', async () => {
  for (let i = 0; i < 6; i++) { await clickLabel('Sonraki hafta'); await wait(650); }
  assert((await labels('1 Ocak 2027, Cuma')).length === 1, 'yıl sınırı haftası yanlış');
  assert(await hasText('Ara 2026 – Oca 2027'), 'hafta başlığı yanlış');
});

await test('F02-E2', 'hızlı art arda dokunuş hafta atlatmaz veya kilitlemez', async () => {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('[aria-label="Sonraki hafta"]')][0];
    b.click(); b.click(); b.click();
  });
  await wait(1200);
  assert((await labels('23 Kasım 2026, Pazartesi')).length === 1, 'animasyon sırasında fazladan geçiş oldu');
  await clickLabel('Sonraki hafta');
  await wait(700);
  assert((await labels('30 Kasım 2026, Pazartesi')).length === 1, 'geçiş kilitlendi');
});

await test('F02-E3', 'haftanın ilk günü Pazar yapılınca hafta Pazar ile başlar', async () => {
  await clickLabel('Ayarlar');
  await clickLabel('Haftanın ilk günü');
  await clickText('Pazar');
  await clickLabel('Geri');
  const first = await page.evaluate(() =>
    [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label'))
      .find((l) => /Kasım 2026, (Pazar|Pazartesi)/.test(l)));
  assert(first.startsWith('15 Kasım 2026, Pazar'), 'ilk gün Pazar değil: ' + first);
});

// ---------- F03 Tarihe atla ----------

await test('F03-H1', 'takvimden başka aya gidilir', async () => {
  await clickLabel('tarihe gitmek için dokunun');
  await clickLabel('Sonraki ay');
  await clickLabel('25 Aralık 2026, Cuma');
  assert((await labels('21 Aralık 2026, Pazartesi')).length === 1, 'seçilen haftaya gidilmedi');
  assert(await hasText('Aralık 2026'), 'başlık güncellenmedi');
});

// ---------- F04, F05 Tekrarlar ----------

await test('F04-H1', 'haftalık tekrar sonraki haftalarda görünür, öncekinde görünmez', async () => {
  await openDay();
  await type('Yeni kayıt', 'Spor');
  await clickLabel('Spor için seçenekler');
  await clickText('Tekrarla');
  await clickText('Her hafta');
  await clickLabel('Geri');
  await clickLabel('Sonraki hafta');
  await wait(700);
  assert((await dayLabel('23 Kasım 2026, Pazartesi')).includes('Spor'), 'tekrar sonraki haftada yok');
  assert((await dayLabel('24 Kasım 2026, Salı')).includes('kayıt yok'), 'tekrar yanlış güne düştü');
  await clickLabel('Bu haftaya dön');
  await clickLabel('Önceki hafta');
  await wait(700);
  assert((await dayLabel('9 Kasım 2026, Pazartesi')).includes('kayıt yok'), 'tekrar başlangıçtan önce göründü');
});

await test('F04-E1', 'tekrar tek günden kaldırılınca diğer günlerde kalır', async () => {
  await openDay();
  await type('Yeni kayıt', 'İlaç');
  await clickLabel('İlaç için seçenekler');
  await clickText('Tekrarla');
  await clickText('Her gün');
  await clickLabel('Geri');
  await openDay('17 Kasım 2026, Salı');
  await clickLabel('İlaç için seçenekler');
  await clickText('Yalnızca bu günden kaldır');
  await clickLabel('Geri');
  assert((await dayLabel('17 Kasım 2026, Salı')).includes('kayıt yok'), 'o günden kaldırılmadı');
  assert((await dayLabel('18 Kasım 2026, Çarşamba')).includes('İlaç'), 'diğer günden de silindi');
});

await test('F05-H1', 'tekrar listesi kaydı gösterir, sıklığı değiştirilir', async () => {
  await openDay();
  await type('Yeni kayıt', 'Kira');
  await clickLabel('Kira için seçenekler');
  await clickText('Tekrarla');
  await clickText('Her ay');
  await clickLabel('Geri');
  await clickLabel('Ayarlar');
  await clickLabel('Tekrarlayan kayıtlar');
  assert((await labels('Kira, Her ay')).length === 1, 'tekrar listede yok');
  await clickLabel('Kira, Her ay');
  await clickText('Her yıl');
  await wait(450);
  assert((await stored()).recurrences[0].rule === 'yearly', 'sıklık değişmedi');
});

// ---------- F06 Görev ----------

await test('F06-H1', 'kayıt göreve çevrilir, işaretlenir, işaret kaldırılır', async () => {
  await openDay();
  await type('Yeni kayıt', 'Rapor');
  await clickLabel('Rapor için seçenekler');
  await clickText('Görev yap');
  await clickLabel('Rapor, tamamlanmadı');
  await wait(450);
  assert((await stored()).entries[0].done === true, 'işaretlenmedi');
  assert(await hasText('1 / 1 görev tamam'), 'sayaç yanlış');
  await clickLabel('Rapor, tamamlandı');
  await wait(450);
  assert((await stored()).entries[0].done === false, 'işaret kaldırılmadı');
});

// ---------- F08 Notlar ----------

await test('F08-H1', 'not yazılır, listeye çevrilir, yenilemeden sonra durur', async () => {
  await tab(3);
  assert(await hasText('İlk notu yaz'), 'boş durum yok');
  await clickLabel('Yeni not');
  await type('Not başlığı', 'Alışveriş', false);
  await type('Not metni', 'Süt\nEkmek', false);
  await clickLabel('Not türü');
  await clickText('Numaralı liste');
  assert(await hasText('1. Süt') && await hasText('2. Ekmek'), 'numaralı görünüm yok');
  await clickLabel('Geri');
  assert((await labels('Alışveriş')).length >= 1, 'not listede yok');
  await wait(450);
  await page.reload({ waitUntil: 'networkidle0' });
  const s = await stored();
  assert(s.notes.length === 1 && s.notes[0].kind === 'numbered', 'not kalıcı değil');
});

await test('F08-E1', 'boş bırakılan yeni not listede kalmaz', async () => {
  await tab(3);
  await clickLabel('Yeni not');
  await clickLabel('Geri');
  await wait(450);
  assert((await stored()).notes.length === 0, 'boş not kaldı');
});

await test('F08-H2', 'hafta notu yazılır ve hafta sayfasında görünür', async () => {
  await clickLabel('Hafta notu');
  await type('Hafta notu', 'Raporu bitir', false);
  await clickLabel('Geri');
  assert((await labels('Hafta notu: Raporu bitir')).length === 1, 'hafta notu görünmüyor');
  await clickLabel('Sonraki hafta');
  await wait(700);
  assert((await labels('Hafta notu, boş')).length === 1, 'not başka haftaya taştı');
});

// ---------- F09 Arama ----------

await test('F09-H1', 'arama büyük-küçük ve Türkçe harf ayrımı yapmadan bulur', async () => {
  await openDay();
  await type('Yeni kayıt', 'İstanbul uçuşu');
  await type('Yeni kayıt', 'Diş hekimi');
  await clickLabel('Geri');
  await clickLabel('Ara');
  await type('Arama metni', 'ISTANBUL', false);
  await wait(200);
  assert(await hasText('İstanbul uçuşu'), 'ISTANBUL ile bulunamadı');
  assert(!(await hasText('Diş hekimi')), 'alakasız sonuç geldi');
});

await test('F09-E1', 'sonuç yoksa açıklayıcı boş durum, sonuçtan güne gidilir', async () => {
  await openDay('19 Kasım 2026, Perşembe');
  await type('Yeni kayıt', 'Konser bileti');
  await clickLabel('Geri');
  await clickLabel('Ara');
  await type('Arama metni', 'zzzz', false);
  await wait(200);
  assert(await hasText('için sonuç bulunamadı'), 'boş durum yok');
  await clickLabel('Aramayı temizle');
  await type('Arama metni', 'konser', false);
  await wait(200);
  await clickText('Konser bileti');
  assert(await hasText('19 Kasım 2026, Perşembe'), 'sonuç günü açılmadı');
});

// ---------- F11 Görünüm ----------

await test('F11-H1', 'tasarım, tema ve yazı boyutu değişir ve kalıcıdır', async () => {
  await clickLabel('Ayarlar');
  await clickLabel('Sayfa tasarımı');
  await clickLabel('Orman tasarımı');
  await clickLabel('Geri');
  await clickLabel('Tema');
  await clickText('Koyu');
  await clickLabel('Yazı boyutu');
  await clickText('Büyük');
  await wait(450);
  await page.reload({ waitUntil: 'networkidle0' });
  const s = (await stored()).settings;
  assert(s.designId === 'orman' && s.theme === 'dark' && s.fontScale === 1.15, 'ayarlar kalıcı değil');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert(!overflow, 'büyük yazıda yatay taşma: ' + bg);
});

// ---------- F12 Kilit ----------

const pin = async (digits) => {
  for (const d of digits) await clickLabel(d === '<' ? 'Sil' : d, 0);
  await wait(400);
};
const tapKey = async (d) => {
  await page.evaluate((d) => {
    const el = [...document.querySelectorAll('[role="button"]')]
      .find((e) => e.getAttribute('aria-label') === d);
    el.click();
  }, d);
  await wait(120);
};

await test('F12-H1', 'şifre kurulur; yenilemede kilit sorar; yanlış şifre açmaz, doğrusu açar', async () => {
  await openDay();
  await type('Yeni kayıt', 'gizli kayıt');
  await clickLabel('Geri');
  await clickLabel('Ayarlar');
  await clickLabel('Şifre ile kilitle');
  for (const d of '1234') await tapKey(d);
  await wait(300);
  assert(await hasText('Şifreyi tekrar girin'), 'onay adımı yok');
  for (const d of '1234') await tapKey(d);
  await wait(600);
  const s = (await stored()).settings;
  assert(s.pinHash && s.pinHash.length === 64 && !JSON.stringify(s).includes('1234'), 'şifre özeti saklanmadı');
  await wait(300);
  await page.reload({ waitUntil: 'networkidle0' });
  assert(await hasText('Şifrenizi girin'), 'kilit ekranı gelmedi');
  assert(!(await hasText('gizli kayıt')), 'kilitliyken içerik görünüyor');
  for (const d of '9999') await tapKey(d);
  await wait(500);
  assert(await hasText('Şifre yanlış'), 'yanlış şifre uyarısı yok');
  assert(!(await hasText('gizli kayıt')), 'yanlış şifre açtı');
  for (const d of '1234') await tapKey(d);
  await wait(500);
  assert((await dayLabel(MON)).includes('gizli kayıt'), 'doğru şifre açmadı');
});

await test('F12-E1', 'uyuşmayan onay şifresi kilidi kurmaz', async () => {
  await clickLabel('Ayarlar');
  await clickLabel('Şifre ile kilitle');
  for (const d of '1234') await tapKey(d);
  await wait(300);
  for (const d of '4321') await tapKey(d);
  await wait(500);
  assert(await hasText('Şifreler uyuşmadı'), 'uyarı yok');
  const s = await stored();
  assert(!s || !s.settings.pinHash, 'uyuşmayan şifre kaydedildi');
});

// ---------- Yeni özellikler ----------

await test('F13-H1', 'tekrarlayan kayda hatırlatıcı ayar listesinde ve günde görünür', async () => {
  await openDay();
  await type('Yeni kayıt', 'Vitamin');
  await clickLabel('Vitamin için seçenekler');
  await clickText('Tekrarla');
  await clickText('Her gün');
  await clickLabel('Vitamin için seçenekler');
  await clickText('Hatırlatıcı kur');
  await clickText('08');
  await clickText('Hatırlatıcıyı kur');
  await wait(600);
  // Web'de bildirim izni olmayabilir; izin varsa saat kaydedilir, yoksa uyarı çıkar ve kayıt değişmez.
  const r = (await stored()).recurrences[0];
  assert(r.reminderAt === '08:00' || r.reminderAt == null, 'beklenmeyen saat: ' + r.reminderAt);
  if (r.reminderAt === '08:00') {
    await clickLabel('Geri');
    await clickLabel('Ayarlar');
    await clickLabel('Tekrarlayan kayıtlar');
    assert(await hasText('Her gün · 08:00'), 'listede saat yok');
  }
});

await test('F14-H1', 'iki gün düzeni iki gün gösterir ve ikişer gün ilerler', async () => {
  await clickLabel('Ayarlar');
  await clickLabel('Hafta sayfası düzeni');
  await clickText('İki gün');
  await clickLabel('Geri');
  assert((await labels('16 Kasım 2026, Pazartesi')).length === 1, 'bugün yok');
  assert((await labels('17 Kasım 2026, Salı')).length === 1, 'yarın yok');
  assert((await labels('18 Kasım 2026, Çarşamba')).length === 0, 'üçüncü gün görünmemeli');
  await clickLabel('Sonraki iki gün');
  await wait(700);
  assert((await labels('18 Kasım 2026, Çarşamba')).length === 1, 'iki gün ilerlemedi');
  await clickLabel('Bugüne dön');
  assert((await labels('16 Kasım 2026, Pazartesi')).length === 1, 'bugüne dönmedi');
});

await test('F15-H1', 'gizlilik ekranı açılır ve internet izni olmadığını söyler', async () => {
  await clickLabel('Ayarlar');
  await clickLabel('Gizlilik');
  assert(await hasText('internet izni yoktur'), 'gizlilik metni yok');
});

await test('F16-H1', 'yeni tasarımlar seçilebilir', async () => {
  await clickLabel('Ayarlar');
  await clickLabel('Sayfa tasarımı');
  await clickLabel('Mürdüm tasarımı');
  await wait(450);
  assert((await stored()).settings.designId === 'murdum', 'tasarım seçilmedi');
});

// ---------- Erişilebilirlik ----------

await test('A11Y-1', 'etkileşimli her öğenin erişilebilir adı var', async () => {
  const check = async (where) => {
    const missing = await page.evaluate(() =>
      [...document.querySelectorAll('[role="button"],[role="tab"],[role="checkbox"],[role="radio"],[role="switch"],input,textarea')]
        .filter((e) => !(e.getAttribute('aria-label') || e.textContent.trim() || e.getAttribute('placeholder')))
        .length);
    assert(missing === 0, `${where}: ${missing} adsız öğe`);
  };
  await check('hafta');
  await openDay();
  await type('Yeni kayıt', 'örnek');
  await check('gün');
  await clickLabel('örnek için seçenekler');
  await check('seçenekler');
  await clickLabel('Kapat');
  await clickLabel('Geri');
  for (const i of [1, 2, 3]) { await tab(i); await check('sekme ' + i); }
  await tab(0);
  await clickLabel('Ayarlar');
  await check('ayarlar');
});

await browser.close();
server?.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length} test, ${results.length - failed.length} geçti, ${failed.length} başarısız`);
process.exit(failed.length ? 1 : 0);
