import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyProgram, buildStudy, parseProgram, parseTeam } from '../src/lib/program';
import { MY_PROGRAM_TEXT } from './programFixture';
import { emptyStore, itemsForDate } from '../src/lib/model';

test('program çözülür, alttanlar öncelikli, çakışma yok', () => {
  const p = parseProgram(MY_PROGRAM_TEXT);
  assert.equal(p.retake.length, 4);
  assert.ok(p.classes.length === 9);
  const team = parseTeam('Pzt-Cum 18:00-19:45, Cmt 10:00-13:00');
  assert.equal(team.length, 6);
  const st = buildStudy(p, team);
  const busy = [...p.classes, ...team];
  for (const s of st) for (const b of busy) if (s.weekday === b.weekday) assert.ok(s.end <= b.start || s.start >= b.end, s.title);
  assert.equal(st.filter((s) => s.title.includes('Dinamik')).length, 3);
  const r = applyProgram(emptyStore(), '2026-12-07', p, team, st, { classes: '2027-01-09', team: '2027-03-21', study: '2027-01-24' }, [['2027-01-11', '2027-01-24']]);
  const mon = itemsForDate(r.store, '2026-12-07');
  assert.ok(mon.some((i) => i.text.includes('Takım')));
  assert.ok(!itemsForDate(r.store, '2027-01-11').some((i) => i.text.includes('Takım')));
  assert.ok(itemsForDate(r.store, '2027-01-25').some((i) => i.text.includes('Takım')));
  assert.ok(!itemsForDate(r.store, '2027-01-11').some((i) => i.text.includes('🎓')));
});
