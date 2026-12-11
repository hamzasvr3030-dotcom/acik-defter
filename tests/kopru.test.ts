import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyDeadlines, applyItems, composeText, entryRow, syncableEntry } from '../src/lib/kopru';
import { emptyStore, Entry } from '../src/lib/model';

const e = (o: Partial<Entry>): Entry => ({ id: 'a', date: '2026-12-10', order: 0, text: 'x', isTask: false, done: false, reminderAt: null, notificationId: null, createdAt: 1, updatedAt: 100, ...o } as Entry);

test('Rota/takvim kayıtları gönderilmez', () => {
  assert.equal(syncableEntry(e({ sourceId: 'rota:1' })), false);
  assert.equal(syncableEntry(e({ sourceId: 'cal:1:2026' })), false);
  assert.equal(syncableEntry(e({ sourceId: 'dl:1:2026' })), true);
});

test('Saat metnin başından alınır', () => {
  assert.equal(entryRow(e({ text: '9:30 Dinamik' })).time, '09:30');
  assert.equal(composeText('Dinamik', '09:30'), '09:30 Dinamik');
  assert.equal(composeText('09:30 Dinamik', '09:30'), '09:30 Dinamik');
  assert.equal(composeText('08:00 Dinamik', '09:30'), '09:30 Dinamik');
});

test('Son düzenlenen kazanır, eski gelen yazılmaz', () => {
  const s = { ...emptyStore(), entries: [e({ text: 'yerel', updatedAt: 200 })] };
  assert.equal(applyItems(s, [{ id: 'a', updated: 150, date: '2026-12-10', text: 'eski' }]).store.entries[0].text, 'yerel');
  assert.equal(applyItems(s, [{ id: 'a', updated: 300, date: '2026-12-10', text: 'yeni' }]).store.entries[0].text, 'yeni');
});

test('Yeni kayıt eklenir; gelecekteki saatliye hatırlatma', () => {
  const r = applyItems(emptyStore(), [{ id: 'b', updated: 5, date: '2099-01-01', time: '10:00', text: 'Toplantı', is_task: 1 }]);
  assert.equal(r.store.entries[0].text, '10:00 Toplantı');
  assert.equal(r.store.entries[0].isTask, true);
  assert.equal(r.schedule.length, 1);
});

test('Silme yalnızca daha yeni işaretle ve aktarılmış kayıtlara dokunmaz', () => {
  const s = { ...emptyStore(), entries: [e({ updatedAt: 200 }), e({ id: 'r', sourceId: 'rota:9', updatedAt: 1 })] };
  assert.equal(applyItems(s, [{ id: 'a', updated: 100, deleted: 1 }]).store.entries.length, 2);
  assert.equal(applyItems(s, [{ id: 'a', updated: 300, deleted: 1 }]).store.entries.length, 1);
  assert.equal(applyItems(s, [{ id: 'r', updated: 300, deleted: 1 }]).store.entries.length, 2);
});

test('Teslimler: ekleme ve tür doğrulama', () => {
  const r = applyDeadlines(emptyStore(), [{ id: 'd', updated: 10, course: 'Dinamik', title: 'Ödev 3', kind: 'tuhaf', due: '2026-12-12' }], () => 0);
  assert.equal(r.store.deadlines[0].kind, 'ödev');
  assert.equal(applyDeadlines(r.store, [{ id: 'd', updated: 5, title: 'eski', due: '2026-12-12' }], () => 10).store.deadlines[0].title, 'Ödev 3');
});

import { resolveCategory } from '../src/lib/kopru';
test('Kategori adla çözülür; bilinmeyen ad yeni kategori olur', () => {
  const s = emptyStore();
  const okul = s.categories.find((c) => c.name === 'Okul')!;
  assert.equal(entryRow(e({ categoryId: okul.id }), s.categories).category, 'Okul');
  assert.equal(resolveCategory(s.categories, 'okul').id, okul.id);
  assert.equal(resolveCategory(s.categories, 'OKUL').id, okul.id);
  const r = resolveCategory(s.categories, 'Spor');
  assert.equal(r.cats.length, s.categories.length + 1);
  const applied = applyItems(s, [{ id: 'z', updated: 5, date: '2099-01-01', text: 'Antrenman', category: 'Spor' }]);
  assert.equal(applied.store.categories.some((c) => c.name === 'Spor'), true);
});
