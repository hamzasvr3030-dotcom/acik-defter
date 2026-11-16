// Uygulama ikonlarını HTML/SVG'den PNG'ye çizer. Kullanım: node brand-src/icon.mjs
import puppeteer from 'puppeteer-core';
const BROWSER = process.env.BROWSER_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

// Simge: açılmış bir defterin iki sayfası, sağ sayfanın köşesi kalkık (sayfa çevirme),
// sol sayfada çizgiler. Kilit yok, açık defter.
const mark = (stroke, fill, page, lines) => `
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
  <path d="M512 330 C 430 280, 320 270, 230 290 L 230 720 C 320 700, 430 710, 512 760 Z" fill="${page}" stroke="${stroke}" stroke-width="30"/>
  <path d="M512 330 C 594 280, 704 270, 794 290 L 794 600 L 700 720 C 640 715, 570 730, 512 760 Z" fill="${page}" stroke="${stroke}" stroke-width="30"/>
  <path d="M794 600 L 700 600 L 700 720" fill="${fill}" stroke="${stroke}" stroke-width="30"/>
  <line x1="290" y1="400" x2="450" y2="420" stroke="${lines}" stroke-width="24"/>
  <line x1="290" y1="480" x2="450" y2="500" stroke="${lines}" stroke-width="24"/>
  <line x1="290" y1="560" x2="410" y2="575" stroke="${lines}" stroke-width="24"/>
  <line x1="574" y1="420" x2="734" y2="400" stroke="${lines}" stroke-width="24"/>
  <line x1="574" y1="500" x2="690" y2="486" stroke="${lines}" stroke-width="24"/>
</g>`;

const svg = (size, inner, bg, scale = 1) => `<!doctype html><html><body style="margin:0">
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
${bg ? `<rect width="1024" height="1024" fill="${bg}"/>` : ''}
<g transform="translate(512 525) scale(${scale}) translate(-512 -525)">${inner}</g>
</svg></body></html>`;

const ACCENT = '#B4472E', PAPER = '#FBF7EF', INK = '#23201A';
const jobs = [
  // iOS / genel ikon: tam dolu, saydamlık yok
  ['assets/icon.png', 1024, svg(1024, mark(INK, ACCENT, PAPER, ACCENT), ACCENT, 1.05), false],
  // Android uyarlanabilir ön plan: güvenli alan için küçük, saydam zemin
  ['assets/android-icon-foreground.png', 1024, svg(1024, mark(INK, ACCENT, PAPER, ACCENT), null, 0.66), true],
  // Tek renk (Android 13 temalı ikon ve bildirim simgesi)
  ['assets/android-icon-monochrome.png', 1024, svg(1024, mark('#FFFFFF', '#FFFFFF', 'none', '#FFFFFF'), null, 0.66), true],
  ['assets/splash-icon.png', 1024, svg(1024, mark(INK, ACCENT, PAPER, ACCENT), null, 1), true],
  ['assets/favicon.png', 48, svg(48, mark(INK, ACCENT, PAPER, ACCENT), ACCENT, 1.05), false],
];

const browser = await puppeteer.launch({ executablePath: BROWSER, headless: true });
const page = await browser.newPage();
for (const [path, size, html, transparent] of jobs) {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.setContent(html.replace('<svg ', `<svg style="display:block" `));
  await page.screenshot({ path, omitBackground: transparent, clip: { x: 0, y: 0, width: size, height: size } });
  console.log('yazıldı', path);
}
await browser.close();
