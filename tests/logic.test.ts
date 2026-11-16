import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, addMonths, dayOfWeek, daysInMonth, diffDays, isValidISO, isValidTime,
  monthGrid, todayISO, weekDates, weekKey, weekStart, weekTitle,
} from '../src/lib/dates';
import {
  addEntry, datesWithItems, deleteEntry, emptyStore, exportBackup, fold, importBackup,
  itemsForDate, makeRecurring, moveEntry, noteLines, occursOn, saveNote, search,
  setWeekNote, skipOccurrence, sortByTime, timeOf, toCSV, toggleDone, toggleTask, updateEntry,
  Recurrence,
} from '../src/lib/model';

// ---------- tarih ----------

test('gün ekleme yıl ve ay sınırını geçer', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-01-01', -1), '2026-12-31');
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(diffDays('2026-03-01', '2026-02-01'), 28);
});

test('yaz saati geçişinde gün atlanmaz', () => {
  // ABD ve AB yaz saati geçiş günleri
  assert.equal(addDays('2026-03-07', 1), '2026-03-08');
  assert.equal(addDays('2026-03-08', 1), '2026-03-09');
  assert.equal(addDays('2026-10-24', 1), '2026-10-25');
  assert.equal(addDays('2026-10-25', 1), '2026-10-26');
  let d = '2026-01-01';
  for (let i = 0; i < 365; i++) d = addDays(d, 1);
  assert.equal(d, '2027-01-01');
});

test('haftanın günü', () => {
  assert.equal(dayOfWeek('2026-11-16'), 1); // Pazartesi
  assert.equal(dayOfWeek('1970-01-01'), 4); // Perşembe
  assert.equal(dayOfWeek('2000-01-01'), 6); // Cumartesi
  assert.equal(dayOfWeek('1969-12-31'), 3); // Çarşamba
});

test('hafta başlangıcı ilk gün ayarına uyar', () => {
  assert.equal(weekStart('2026-11-18', 1), '2026-11-16');
  assert.equal(weekStart('2026-11-18', 0), '2026-11-15');
  assert.equal(weekStart('2026-11-18', 6), '2026-11-14');
  assert.equal(weekStart('2026-11-16', 1), '2026-11-16');
  assert.equal(weekStart('2026-11-15', 1), '2026-11-09');
  const w = weekDates('2027-01-01', 1);
  assert.deepEqual(w, [
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
    '2027-01-01', '2027-01-02', '2027-01-03',
  ]);
});

test('hafta notu anahtarı ilk gün ayarı değişse de aynı kalır', () => {
  const mon = weekKey(weekStart('2026-11-18', 1));
  const sun = weekKey(weekStart('2026-11-18', 0));
  const sat = weekKey(weekStart('2026-11-18', 6));
  assert.equal(mon, '2026-11-16');
  assert.equal(sun, mon);
  assert.equal(sat, mon);
});

test('ay ızgarası 42 gün ve ayın 1 günü ilk satırda', () => {
  for (const first of [0, 1, 6]) {
    const g = monthGrid(2026, 11, first);
    assert.equal(g.length, 42);
    assert.ok(g.indexOf('2026-11-01') < 7);
    assert.ok(g.includes('2026-11-30'));
    assert.equal(dayOfWeek(g[0]), first);
  }
});

test('ay sayısı ve ay ekleme', () => {
  assert.equal(daysInMonth(2024, 2), 29);
  assert.equal(daysInMonth(2026, 2), 28);
  assert.equal(daysInMonth(2100, 2), 28);
  assert.deepEqual(addMonths(2026, 12, 1), { y: 2027, m: 1 });
  assert.deepEqual(addMonths(2026, 1, -1), { y: 2025, m: 12 });
  assert.deepEqual(addMonths(2026, 11, -23), { y: 2024, m: 12 });
});

test('geçerlilik denetimleri', () => {
  assert.ok(isValidISO('2024-02-29'));
  assert.ok(!isValidISO('2026-02-29'));
  assert.ok(!isValidISO('2026-13-01'));
  assert.ok(!isValidISO('2026-1-1'));
  assert.ok(!isValidISO(20260101));
  assert.ok(isValidTime('00:00'));
  assert.ok(isValidTime('23:59'));
  assert.ok(!isValidTime('24:00'));
  assert.ok(!isValidTime('9:00'));
});

test('hafta başlığı', () => {
  assert.equal(weekTitle(weekDates('2026-11-18', 1)), 'Kasım 2026');
  assert.equal(weekTitle(weekDates('2026-12-01', 1)), 'Kas – Ara 2026');
  assert.equal(weekTitle(weekDates('2027-01-01', 1)), 'Ara 2026 – Oca 2027');
});

test('bugün yerel takvim gününü verir', () => {
  assert.equal(todayISO(new Date(2026, 10, 16, 23, 59)), '2026-11-16');
  assert.equal(todayISO(new Date(2026, 0, 1, 0, 0)), '2026-01-01');
});

// ---------- tekrarlar ----------

const rec = (rule: Recurrence['rule'], startDate: string): Recurrence => ({
  id: 'r1', text: 'x', rule, startDate, isTask: false, skipped: [], doneDates: [],
});

test('tekrar başlangıçtan önce görünmez', () => {
  assert.ok(!occursOn(rec('daily', '2026-11-16'), '2026-11-15'));
  assert.ok(occursOn(rec('daily', '2026-11-16'), '2026-11-16'));
  assert.ok(occursOn(rec('daily', '2026-11-16'), '2030-01-01'));
});

test('haftalık tekrar aynı hafta gününe düşer', () => {
  const r = rec('weekly', '2026-11-16');
  assert.ok(occursOn(r, '2026-11-23'));
  assert.ok(occursOn(r, '2027-11-15'));
  assert.ok(!occursOn(r, '2026-11-24'));
});

test('aylık tekrar ayın 31 gününde kısa aylarda son güne düşer', () => {
  const r = rec('monthly', '2026-01-31');
  assert.ok(occursOn(r, '2026-02-28'));
  assert.ok(!occursOn(r, '2026-02-27'));
  assert.ok(occursOn(r, '2026-03-31'));
  assert.ok(!occursOn(r, '2026-03-30'));
  assert.ok(occursOn(r, '2026-04-30'));
  assert.ok(occursOn(r, '2028-02-29'));
});

test('yıllık 29 Şubat tekrarı artık olmayan yılda 28 Şubat', () => {
  const r = rec('yearly', '2024-02-29');
  assert.ok(occursOn(r, '2025-02-28'));
  assert.ok(!occursOn(r, '2025-03-01'));
  assert.ok(occursOn(r, '2028-02-29'));
  assert.ok(!occursOn(r, '2028-02-28'));
});

test('atlanan gün görünmez', () => {
  const r = { ...rec('daily', '2026-11-16'), skipped: ['2026-11-18'] };
  assert.ok(!occursOn(r, '2026-11-18'));
  assert.ok(occursOn(r, '2026-11-19'));
});

// ---------- kayıtlar ----------

test('kayıt ekleme sırayı korur ve boş metni reddeder', () => {
  let s = emptyStore();
  s = addEntry(s, '2026-11-16', '  süt al ', 1, 'a');
  s = addEntry(s, '2026-11-16', 'toplantı', 2, 'b');
  s = addEntry(s, '2026-11-16', '   ', 3, 'c');
  s = addEntry(s, '2026-11-17', 'başka gün', 4, 'd');
  const items = itemsForDate(s, '2026-11-16');
  assert.deepEqual(items.map((i) => i.text), ['süt al', 'toplantı']);
  assert.equal(itemsForDate(s, '2026-11-17').length, 1);
  assert.equal(itemsForDate(s, '2026-11-18').length, 0);
});

test('güncelle, sil, taşı', () => {
  let s = emptyStore();
  s = addEntry(s, '2026-11-16', 'bir', 1, 'a');
  s = addEntry(s, '2026-11-17', 'iki', 2, 'b');
  s = updateEntry(s, 'a', { text: 'bir!' }, 5);
  assert.equal(itemsForDate(s, '2026-11-16')[0].text, 'bir!');
  s = moveEntry(s, 'a', '2026-11-17', 6);
  assert.equal(itemsForDate(s, '2026-11-16').length, 0);
  assert.deepEqual(itemsForDate(s, '2026-11-17').map((i) => i.text), ['iki', 'bir!']);
  s = deleteEntry(s, 'b');
  assert.deepEqual(itemsForDate(s, '2026-11-17').map((i) => i.text), ['bir!']);
});

test('görev işareti: tek kayıt ve tekrar için gün bazında', () => {
  let s = emptyStore();
  s = addEntry(s, '2026-11-16', 'spor', 1, 'a');
  s = toggleTask(s, itemsForDate(s, '2026-11-16')[0], 2);
  s = toggleDone(s, itemsForDate(s, '2026-11-16')[0], 3);
  assert.ok(itemsForDate(s, '2026-11-16')[0].done);
  s = makeRecurring(s, 'a', 'daily', 'r');
  assert.equal(s.entries.length, 0);
  assert.ok(itemsForDate(s, '2026-11-16')[0].done, 'tamamlanmışlık ilk güne taşınır');
  assert.ok(!itemsForDate(s, '2026-11-17')[0].done);
  s = toggleDone(s, itemsForDate(s, '2026-11-17')[0], 4);
  assert.ok(itemsForDate(s, '2026-11-17')[0].done);
  assert.ok(!itemsForDate(s, '2026-11-18')[0].done);
  s = toggleDone(s, itemsForDate(s, '2026-11-17')[0], 5);
  assert.ok(!itemsForDate(s, '2026-11-17')[0].done);
});

test('tekrarı tek gün için atlama diğer günleri etkilemez', () => {
  let s = emptyStore();
  s = addEntry(s, '2026-11-16', 'ilaç', 1, 'a');
  s = makeRecurring(s, 'a', 'daily', 'r');
  s = skipOccurrence(s, 'r', '2026-11-18');
  s = skipOccurrence(s, 'r', '2026-11-18');
  assert.equal(itemsForDate(s, '2026-11-18').length, 0);
  assert.equal(itemsForDate(s, '2026-11-19').length, 1);
  assert.equal(s.recurrences[0].skipped.length, 1);
});

test('ay ızgarası noktaları kayıt ve tekrarları kapsar', () => {
  let s = emptyStore();
  s = addEntry(s, '2026-11-03', 'a', 1, 'a');
  s = addEntry(s, '2026-11-10', 'b', 2, 'b');
  s = makeRecurring(s, 'b', 'weekly', 'r');
  const set = datesWithItems(s, monthGrid(2026, 11, 1));
  assert.ok(set.has('2026-11-03'));
  assert.ok(set.has('2026-11-10'));
  assert.ok(set.has('2026-11-17'));
  assert.ok(!set.has('2026-11-04'));
  assert.ok(!set.has('2026-11-02'));
});

// ---------- saate göre sıralama ----------

test('metnin başındaki saat tanınır', () => {
  assert.equal(timeOf({ text: '9:30 doktor', reminderAt: null }), 570);
  assert.equal(timeOf({ text: '09.05 kahvaltı', reminderAt: null }), 545);
  assert.equal(timeOf({ text: ' 23:59 son', reminderAt: null }), 1439);
  assert.equal(timeOf({ text: '25:00 geçersiz', reminderAt: null }), null);
  assert.equal(timeOf({ text: '12:75 geçersiz', reminderAt: null }), null);
  assert.equal(timeOf({ text: '3.14159 pi sayısı', reminderAt: null }), null);
  assert.equal(timeOf({ text: 'saat 9:30 doktor', reminderAt: null }), null);
  assert.equal(timeOf({ text: 'ilaç', reminderAt: '08:15' }), 495);
  assert.equal(timeOf({ text: '10:00 ilaç', reminderAt: '08:15' }), 600);
});

test('saatli kayıtlar saat sırasıyla üstte, saatsizler yazıldığı sırayla altta', () => {
  let s = emptyStore();
  s = addEntry(s, '2026-11-16', 'market', 1, 'a');
  s = addEntry(s, '2026-11-16', '18:00 akşam yemeği', 2, 'b');
  s = addEntry(s, '2026-11-16', 'telefon et', 3, 'c');
  s = addEntry(s, '2026-11-16', '9:00 toplantı', 4, 'd');
  s = addEntry(s, '2026-11-16', '9:00 aynı saat sonra yazıldı', 5, 'e');
  assert.deepEqual(itemsForDate(s, '2026-11-16').map((i) => i.id), ['d', 'e', 'b', 'a', 'c']);
  const off = { ...s, settings: { ...s.settings, autoTimeSort: false } };
  assert.deepEqual(itemsForDate(off, '2026-11-16').map((i) => i.id), ['a', 'b', 'c', 'd', 'e']);
  const plain = itemsForDate(off, '2026-11-16').filter((i) => i.id === 'a' || i.id === 'c');
  assert.equal(sortByTime(plain), plain, 'saatli kayıt yoksa dizi aynen döner');
});

// ---------- notlar ----------

test('notlar ve liste satırları', () => {
  let s = emptyStore();
  s = saveNote(s, { id: 'n', title: 'Alışveriş', body: 'süt\n\nekmek', kind: 'numbered', updatedAt: 1 });
  s = saveNote(s, { id: 'n', title: 'Alışveriş', body: 'süt\nekmek\nyumurta', kind: 'bulleted', updatedAt: 2 });
  assert.equal(s.notes.length, 1);
  assert.deepEqual(noteLines(s.notes[0]), ['• süt', '• ekmek', '• yumurta']);
  assert.deepEqual(noteLines({ body: 'a\n\nb', kind: 'numbered' }), ['1. a', '2. b']);
  assert.deepEqual(noteLines({ body: 'a\n\nb', kind: 'note' }), ['a', '', 'b']);
  s = setWeekNote(s, '2026-11-16', 'hafta hedefi');
  assert.equal(s.weekNotes['2026-11-16'], 'hafta hedefi');
  s = setWeekNote(s, '2026-11-16', '  ');
  assert.ok(!('2026-11-16' in s.weekNotes));
});

// ---------- arama ----------

test('arama Türkçe harflerde büyük-küçük ayrımı yapmaz', () => {
  assert.equal(fold('İSTANBUL'), fold('istanbul'));
  assert.equal(fold('ISPARTA'), fold('ısparta'));
  assert.equal(fold('Çiğ Köfte'), 'çiğ köfte');
  let s = emptyStore();
  s = addEntry(s, '2026-11-16', 'İstanbul uçuşu', 1, 'a');
  s = addEntry(s, '2026-11-20', 'ISPARTA gezisi', 2, 'b');
  s = addEntry(s, '2026-11-18', 'diş hekimi', 3, 'c');
  s = saveNote(s, { id: 'n', title: 'Tatil', body: 'istanbul otel', kind: 'note', updatedAt: 1 });
  assert.deepEqual(search(s, 'istanbul').map((h) => h.id), ['a', 'n']);
  assert.deepEqual(search(s, 'ısparta').map((h) => h.id), ['b']);
  assert.deepEqual(search(s, 'DİŞ').map((h) => h.id), ['c']);
  assert.deepEqual(search(s, '   '), []);
  assert.deepEqual(search(s, 'yok böyle bir şey'), []);
  // yeni tarih önce
  assert.deepEqual(search(s, 'i').filter((h) => h.type === 'entry').map((h) => h.id), ['b', 'c', 'a']);
});

// ---------- yedek ----------

test('yedek gidiş-dönüş veriyi korur, kilidi taşımaz', () => {
  let s = emptyStore();
  s = addEntry(s, '2026-11-16', 'bir', 1, 'a');
  s = updateEntry(s, 'a', { reminderAt: '09:30', notificationId: 'xyz' }, 2);
  s = addEntry(s, '2026-11-17', 'iki', 3, 'b');
  s = makeRecurring(s, 'b', 'monthly', 'r');
  s = saveNote(s, { id: 'n', title: 't', body: 'b', kind: 'bulleted', updatedAt: 1 });
  s = setWeekNote(s, '2026-11-16', 'not');
  s = { ...s, settings: { ...s.settings, pinHash: 'h', pinSalt: 's', designId: 'orman', firstDayOfWeek: 0 } };

  const json = exportBackup(s, 100);
  assert.ok(!json.includes('"pinHash":"h"'));
  assert.ok(!json.includes('xyz'));

  const target = { ...emptyStore(), settings: { ...emptyStore().settings, pinHash: 'mine', pinSalt: 'salt' } };
  const res = importBackup(json, target);
  assert.ok(res.ok);
  if (!res.ok) return;
  assert.equal(res.store.entries.length, 1);
  assert.equal(res.store.entries[0].reminderAt, '09:30');
  assert.equal(res.store.entries[0].notificationId, null);
  assert.equal(res.store.recurrences[0].rule, 'monthly');
  assert.equal(res.store.notes[0].kind, 'bulleted');
  assert.equal(res.store.weekNotes['2026-11-16'], 'not');
  assert.equal(res.store.settings.designId, 'orman');
  assert.equal(res.store.settings.firstDayOfWeek, 0);
  assert.equal(res.store.settings.pinHash, 'mine', 'cihazın kendi kilidi korunur');
});

test('bozuk veya yabancı yedek reddedilir', () => {
  const cur = emptyStore();
  const bad = [
    'bu json değil',
    '{}',
    '[]',
    'null',
    JSON.stringify({ kind: 'baska-uygulama', store: {} }),
    JSON.stringify({ kind: 'haftalik-planlayici-yedek', store: { version: 2, entries: [], recurrences: [], notes: [] } }),
    JSON.stringify({ kind: 'haftalik-planlayici-yedek', store: { version: 1, entries: 'x', recurrences: [], notes: [] } }),
    JSON.stringify({ kind: 'haftalik-planlayici-yedek', store: { version: 1, entries: [{ id: 'a', date: '2026-02-30', text: 'x' }], recurrences: [], notes: [] } }),
    JSON.stringify({ kind: 'haftalik-planlayici-yedek', store: { version: 1, entries: [], recurrences: [{ id: 'r', text: 'x', startDate: '2026-01-01', rule: 'hourly' }], notes: [] } }),
    JSON.stringify({ kind: 'haftalik-planlayici-yedek', store: { version: 1, entries: [], recurrences: [], notes: [{ id: 'n' }] } }),
  ];
  for (const b of bad) {
    const res = importBackup(b, cur);
    assert.equal(res.ok, false, b.slice(0, 60));
  }
});

test('yedekteki geçersiz ayarlar mevcut ayarla değiştirilir', () => {
  const json = JSON.stringify({
    kind: 'haftalik-planlayici-yedek',
    store: {
      version: 1, entries: [], recurrences: [], notes: [],
      settings: { firstDayOfWeek: 3, theme: 'pembe', fontScale: 99, fontId: 'comic' },
    },
  });
  const res = importBackup(json, emptyStore());
  assert.ok(res.ok);
  if (!res.ok) return;
  assert.equal(res.store.settings.firstDayOfWeek, 1);
  assert.equal(res.store.settings.theme, 'system');
  assert.equal(res.store.settings.fontScale, 1);
  assert.equal(res.store.settings.fontId, 'sans');
});

// ---------- CSV ----------

test('CSV virgül, tırnak ve formül başlangıcını güvenli yazar', () => {
  let s = emptyStore();
  s = addEntry(s, '2026-11-17', 'ekmek, süt', 1, 'a');
  s = addEntry(s, '2026-11-16', 'o "özel" gün', 2, 'b');
  s = addEntry(s, '2026-11-18', '=TOPLA(A1)', 3, 'c');
  const lines = toCSV(s).replace('﻿', '').trim().split('\r\n');
  assert.equal(lines[0], 'tarih,metin,görev,tamamlandı,hatırlatıcı,tekrar');
  assert.equal(lines[1], '2026-11-16,"o ""özel"" gün",hayır,,,');
  assert.equal(lines[2], '2026-11-17,"ekmek, süt",hayır,,,');
  assert.ok(lines[3].startsWith("2026-11-18,'=TOPLA(A1)"));
});
