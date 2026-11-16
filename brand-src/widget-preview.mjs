// Widget seçicide görünen önizleme görseli. Kullanım: node brand-src/widget-preview.mjs
import puppeteer from 'puppeteer-core';
const BROWSER = process.env.BROWSER_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const html = `<!doctype html><html><body style="margin:0;background:transparent">
<div style="width:520px;height:320px;box-sizing:border-box;padding:36px;border-radius:44px;background:#fbf7ef;font-family:Segoe UI,Roboto,sans-serif;color:#23201a">
  <div style="display:flex;align-items:center;gap:22px">
    <div style="font-size:64px;font-weight:700;color:#b4472e;line-height:1">16</div>
    <div style="flex:1"><div style="font-size:24px;font-weight:700;color:#b4472e;letter-spacing:1px">PAZARTESİ</div>
    <div style="font-size:24px;color:#6a6254">Kasım 2026</div></div>
    <div style="font-size:26px;font-weight:600;color:#6a6254">1/2</div>
  </div>
  <div style="height:2px;background:#e2d9c8;margin:20px 0"></div>
  <div style="font-size:30px;line-height:46px">• 09:00 Toplantı<br><span style="color:#6a6254">✓ Market alışverişi</span><br>○ Raporu gönder</div>
</div></body></html>`;
const b = await puppeteer.launch({ executablePath: BROWSER, headless: true });
const p = await b.newPage();
await p.setViewport({ width: 520, height: 320 });
await p.setContent(html);
await p.screenshot({ path: 'assets/widget-preview.png', omitBackground: true });
await b.close();
console.log('yazıldı assets/widget-preview.png');
