import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac, pbkdf2Sync } from 'node:crypto';
import { hmac, pbkdf2, seal, sha256, unseal } from '../src/lib/seal';
import { parseNL } from '../src/lib/nl';
import { carryOver, applyExamWeek, nextImportant } from '../src/lib/defter';
import { addEntry, emptyStore, exportBackup, importBackup } from '../src/lib/model';

const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');
const u8 = (s: string) => new TextEncoder().encode(s);

test('sha256 / hmac / pbkdf2 Node ile aynı', () => {
  for (const s of ['', 'abc', 'x'.repeat(55), 'y'.repeat(64), 'ğüşİı'.repeat(40)]) {
    assert.equal(hex(sha256(u8(s))), createHash('sha256').update(s).digest('hex'));
    assert.equal(hex(hmac(u8('anahtar'), u8(s))), createHmac('sha256', 'anahtar').update(s).digest('hex'));
  }
  assert.equal(hex(pbkdf2(u8('parola'), u8('tuz'), 50, 64)), pbkdf2Sync('parola', 'tuz', 50, 64, 'sha256').toString('hex'));
});

test('şifreli yedek: doğru parola açar, yanlış parola ve bozulma reddedilir', () => {
  const r = new Uint8Array(32).map((_, i) => i * 7);
  const box = seal('merhaba defter ğüş', 'gizli', r);
  assert.equal(unseal(box, 'gizli'), 'merhaba defter ğüş');
  assert.equal(unseal(box, 'yanlis'), null);
  const o = JSON.parse(box);
  o.data = (o.data[0] === 'A' ? 'B' : 'A') + o.data.slice(1);
  assert.equal(unseal(JSON.stringify(o), 'gizli'), null);
});

test('doğal dil: yarın, saat, her pazartesi, hatırlatma, kategori', () => {
  const today = '2026-11-28'; // Cumartesi
  let p = parseNL('yarın 15:00 dişçi', today, today);
  assert.deepEqual([p.date, p.time, p.title, p.rule], ['2026-11-29', '15:00', 'Dişçi', null]);
  p = parseNL('her pazartesi 18:00 spor #kulüp', today, today);
  assert.deepEqual([p.date, p.time, p.title, p.rule, p.category], ['2026-11-30', '18:00', 'Spor', 'weekly', 'kulüp']);
  p = parseNL('haftaya cuma sınav 30 dk önce hatırlat saat 9', today, today);
  assert.deepEqual([p.date, p.time, p.title, p.remind], ['2026-12-04', '09:00', 'Sınav', 30]);
  p = parseNL('12 aralık proje teslimi', today, today);
  assert.deepEqual([p.date, p.title], ['2026-12-12', 'Proje teslimi']);
  p = parseNL('akşam 7 sinema', today, today);
  assert.equal(p.time, '19:00');
  p = parseNL('süt al', today, today);
  assert.equal(p.understood, false);
});

test('toplu taşıma, sınav şablonu, yıllık önemli gün', () => {
  let s = addEntry(emptyStore(), '2026-11-24', 'Lab raporu', 1, 'a', { isTask: true });
  s = addEntry(s, '2026-11-25', 'Market', 2, 'b', { isTask: true, done: true });
  const r = carryOver(s, '2026-11-25', 1);
  assert.equal(r.moved, 1);
  assert.equal(r.store.entries.find((e) => e.id === 'a')!.date, '2026-12-01');
  const ex = applyExamWeek(emptyStore(), [{ name: 'Fizik', date: '2026-12-10', time: '09:00' }], 2, '19:00');
  assert.equal(ex.n, 3);
  assert.equal(nextImportant({ id: 'x', title: 'Yılbaşı', date: '2026-01-01', yearly: true, emoji: '', note: '' }, '2026-11-28'), '2027-01-01');
});

test('2.0 alanları yedekte korunur', () => {
  const s = {
    ...emptyStore(),
    important: [{ id: 'a', title: 'Yılbaşı', date: '2027-01-01', yearly: true, emoji: '🎉', note: '' }],
    priorities: { '2026-11-23': [{ text: 'Vize', done: true }] },
  };
  const back = importBackup(exportBackup(s, 1), emptyStore());
  assert.ok(back.ok);
  if (back.ok) {
    assert.equal(back.store.important[0].title, 'Yılbaşı');
    assert.equal(back.store.priorities['2026-11-23'][0].text, 'Vize');
    assert.equal(back.store.categories.length, 3);
  }
});
