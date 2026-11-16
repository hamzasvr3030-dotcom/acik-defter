import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCalendarEvent } from '../src/lib/calendar';
import {
  addEntry, emptyStore, exportBackup, importBackup, importCalendarEvents, itemsForDate,
  makeRecurring, nextOccurrences, updateEntry, Recurrence,
} from '../src/lib/model';

const rec = (rule: Recurrence['rule'], startDate: string, skipped: string[] = []): Recurrence => ({
  id: 'r', text: 'x', rule, startDate, isTask: false, skipped, doneDates: [], reminderAt: '08:00',
});

test('sonraki tekrar günleri: sayı ve ufuk sınırı, atlanan günler hariç', () => {
  assert.deepEqual(nextOccurrences(rec('daily', '2026-11-10'), '2026-11-16', 3, 60),
    ['2026-11-16', '2026-11-17', '2026-11-18']);
  assert.deepEqual(nextOccurrences(rec('daily', '2026-11-20'), '2026-11-16', 2, 60),
    ['2026-11-20', '2026-11-21'], 'başlangıçtan önce plan yok');
  assert.deepEqual(nextOccurrences(rec('weekly', '2026-11-16', ['2026-11-23']), '2026-11-16', 3, 60),
    ['2026-11-16', '2026-11-30', '2026-12-07']);
  assert.deepEqual(nextOccurrences(rec('monthly', '2026-01-31'), '2026-11-16', 10, 60),
    ['2026-11-30', '2026-12-31']);
  assert.deepEqual(nextOccurrences(rec('yearly', '2024-03-01'), '2026-11-16', 10, 60), []);
});

test('tekrara çevrilen kaydın hatırlatıcı saati tekrara geçer ve günlerde görünür', () => {
  let s = emptyStore();
  s = addEntry(s, '2026-11-16', 'ilaç', 1, 'a');
  s = updateEntry(s, 'a', { reminderAt: '09:00', notificationId: 'n1' }, 2);
  s = makeRecurring(s, 'a', 'daily', 'r');
  assert.equal(s.recurrences[0].reminderAt, '09:00');
  assert.equal(itemsForDate(s, '2026-11-20')[0].reminderAt, '09:00');
});

test('tekrar hatırlatıcısı yedekte korunur, bozuk saat atılır', () => {
  let s = emptyStore();
  s = addEntry(s, '2026-11-16', 'ilaç', 1, 'a');
  s = makeRecurring(s, 'a', 'daily', 'r');
  s = { ...s, recurrences: [{ ...s.recurrences[0], reminderAt: '07:30' }] };
  const back = importBackup(exportBackup(s, 1), emptyStore());
  assert.ok(back.ok && back.store.recurrences[0].reminderAt === '07:30');
  const bad = JSON.parse(exportBackup(s, 1));
  bad.store.recurrences[0].reminderAt = '99:99';
  const res = importBackup(JSON.stringify(bad), emptyStore());
  assert.ok(res.ok && res.store.recurrences[0].reminderAt === null);
});

test('takvim etkinliği dönüşümü: saatli yerel, tüm gün UTC günü, son gün dahil', () => {
  const timed = toCalendarEvent({
    id: '1', title: 'Doktor', allDay: false,
    startDate: new Date(2026, 10, 18, 14, 5), endDate: new Date(2026, 10, 18, 15, 0),
  });
  assert.deepEqual(timed, {
    id: '1', title: 'Doktor', start: { date: '2026-11-18', time: '14:05' }, lastDay: '2026-11-18', allDay: false,
  });
  const allDay = toCalendarEvent({
    id: '2', title: 'Tatil', allDay: true,
    startDate: '2026-11-20T00:00:00.000Z', endDate: '2026-11-23T00:00:00.000Z',
  });
  assert.equal(allDay.start.date, '2026-11-20');
  assert.equal(allDay.lastDay, '2026-11-22', 'bitiş günü hariç tutulur');
  const single = toCalendarEvent({
    id: '3', title: 'Bayram', allDay: true,
    startDate: '2026-11-20T00:00:00.000Z', endDate: '2026-11-20T00:00:00.000Z',
  });
  assert.equal(single.lastDay, '2026-11-20');
});

test('takvimden alma: saat ön ek, çok günlü yayılım, ikinci almada tekrar yok', () => {
  const events = [
    { id: 'e1', title: 'Toplantı', start: { date: '2026-11-18', time: '09:30' }, lastDay: '2026-11-18', allDay: false },
    { id: 'e2', title: 'Tatil', start: { date: '2026-11-20', time: null }, lastDay: '2026-11-22', allDay: true },
    { id: 'e3', title: '   ', start: { date: '2026-11-19', time: null }, lastDay: '2026-11-19', allDay: true },
  ];
  let r = importCalendarEvents(emptyStore(), events, 1);
  assert.equal(r.added, 5);
  assert.equal(itemsForDate(r.store, '2026-11-18')[0].text, '09:30 Toplantı');
  assert.deepEqual(['2026-11-20', '2026-11-21', '2026-11-22'].map((d) => itemsForDate(r.store, d)[0]?.text),
    ['Tatil', 'Tatil', 'Tatil']);
  assert.equal(itemsForDate(r.store, '2026-11-19')[0].text, 'Adsız etkinlik');
  const again = importCalendarEvents(r.store, events, 2);
  assert.equal(again.added, 0);
  assert.equal(again.skipped, 5);
  assert.equal(again.store.entries.length, 5);
});

test('çok uzun tüm gün etkinliği 14 günle sınırlanır', () => {
  const r = importCalendarEvents(emptyStore(), [
    { id: 'x', title: 'Uzun', start: { date: '2026-01-01', time: null }, lastDay: '2026-12-31', allDay: true },
  ], 1);
  assert.equal(r.added, 14);
});

test('takvimden gelen kaynak kimliği yedekte korunur', () => {
  const r = importCalendarEvents(emptyStore(), [
    { id: 'e1', title: 'A', start: { date: '2026-11-18', time: null }, lastDay: '2026-11-18', allDay: true },
  ], 1);
  const back = importBackup(exportBackup(r.store, 1), emptyStore());
  assert.ok(back.ok);
  if (!back.ok) return;
  assert.equal(importCalendarEvents(back.store, [
    { id: 'e1', title: 'A', start: { date: '2026-11-18', time: null }, lastDay: '2026-11-18', allDay: true },
  ], 2).added, 0);
});
