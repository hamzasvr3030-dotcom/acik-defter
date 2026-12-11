// Okul ekranı: ödev/proje/sınav teslimleri, not ortalaması, takvime aktarma.

import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { ISODate, addDays, formatShort, isValidISO, todayISO } from '../lib/dates';
import { CourseGrade, Deadline, newId } from '../lib/model';
import { parseProgram } from '../lib/program';
import { addStudyFor, buildIcs, courseAvg, gpa, leftLabel, letterOf, needFor, newCourse, upcoming } from '../lib/school';
import { cancelReminder, scheduleReminder } from '../notify';
import { useNav } from '../nav';
import { useStore } from '../store';
import { tx, useTheme } from '../theme';
import { Button, Icon, Screen, TopBar } from '../ui';
import { inputStyle } from './Defter2';
import { MY_PROGRAM } from './Eco3';

const KINDS: Deadline['kind'][] = ['ödev', 'proje', 'rapor', 'quiz', 'sınav'];

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: on ? t.c.accent : t.c.surface, marginRight: 6, marginBottom: 6 }}>
      <Text style={[tx(t, 'sm', on ? '#fff' : t.c.text)]}>{label}</Text>
    </Pressable>
  );
}

export async function exportIcs(store: Parameters<typeof buildIcs>[0]) {
  const { ics, count } = buildIcs(store, todayISO());
  const file = new File(Paths.cache, `acik-defter-${todayISO()}.ics`);
  if (file.exists) file.delete();
  file.create();
  await file.write(ics);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/calendar', dialogTitle: `Takvime aktar (${count} etkinlik)` });
}

export function SchoolScreen() {
  const t = useTheme();
  const nav = useNav();
  const { store, update } = useStore();
  const [tab, setTab] = useState<0 | 1>(0);
  const today = todayISO();
  const courses = useMemo(() => {
    const p = parseProgram(MY_PROGRAM);
    return Array.from(new Set([...p.retake, ...p.courses, ...store.grades.map((g) => g.name)]));
  }, [store.grades]);

  return (
    <Screen>
      <TopBar title="Okul" onBack={nav.pop} right={
        <Pressable onPress={() => void exportIcs(store).catch((e) => Alert.alert('Aktarılamadı', String(e)))} hitSlop={10} style={{ padding: 8 }}>
          <Icon name="calendar-outline" size={22} />
        </Pressable>} />
      <View style={{ flexDirection: 'row', paddingHorizontal: t.space[4], marginBottom: t.space[2] }}>
        <Chip label={`Teslimler (${upcoming(store, today).length})`} on={tab === 0} onPress={() => setTab(0)} />
        <Chip label="Not ortalaması" on={tab === 1} onPress={() => setTab(1)} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: t.space[4], gap: t.space[2], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
        {tab === 0 ? <Deadlines courses={courses} /> : <Grades courses={courses} />}
        <Text style={tx(t, 'xs', t.c.muted)}>Sağ üstteki takvim düğmesi: önümüzdeki 4 ayın dersleri, çalışma blokları ve teslimleri .ics dosyası olarak paylaşılır; Google Takvim'de "İçe aktar" ile eklenir.</Text>
      </ScrollView>
    </Screen>
  );
}

function Deadlines({ courses }: { courses: string[] }) {
  const t = useTheme();
  const { store, update } = useStore();
  const today = todayISO();
    const [course, setCourse] = useState('');
    const [title, setTitle] = useState('');
    const [kind, setKind] = useState<Deadline['kind']>('ödev');
    const [due, setDue] = useState<string>(addDays(today, 7));
    const [time, setTime] = useState('');
    const [rem, setRem] = useState<0 | 1 | 2>(0);   // 0: bir gün önce 19:00 · 1: iki gün önce 19:00 · 2: aynı gün 08:00
    const [showDone, setShowDone] = useState(false);
    const list = upcoming(store, today);
    const late = store.deadlines.filter((d) => !d.done && d.due < today);
    const done = store.deadlines.filter((d) => d.done).sort((a, b) => (a.due < b.due ? 1 : -1));
    const okTime = !time || /^\d{1,2}:\d{2}$/.test(time);

    const add = async () => {
      const remind = rem === 0 ? null : rem === 1 ? `${addDays(due as ISODate, -2)} 19:00` : `${due} 08:00`;
      const d: Deadline = { id: newId(), course: course.trim(), title: title.trim(), kind, due: due as ISODate, time: time ? time.padStart(5, '0') : null, done: false, notifId: null, remind };
      const [rd, rt] = remind ? remind.split(' ') : [addDays(d.due, -1), '19:00'];
      const r = await scheduleReminder(rd as ISODate, rt, `${rem === 2 ? 'Bugün' : rem === 1 ? '2 gün sonra' : 'Yarın'} ${d.kind}: ${d.course ? d.course + ' – ' : ''}${d.title}`).catch(() => null);
      update((s) => ({ ...s, deadlines: [...s.deadlines, { ...d, notifId: r && r.ok ? r.id : null }] }));
      setTitle(''); setTime('');
    };
    const row = (d: Deadline) => {
      const n = Math.round((Date.parse(d.due) - Date.parse(today)) / 86_400_000);
      const col = d.done ? t.c.muted : n <= 1 ? '#dc2626' : n <= 3 ? '#d97706' : t.c.accent;
      return (
        <View key={d.id} style={{ padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.c.surface, borderLeftWidth: 4, borderLeftColor: col }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={[tx(t, 'base'), { fontWeight: '600', textDecorationLine: d.done ? 'line-through' : 'none' }]}>{d.title}</Text>
              <Text style={tx(t, 'xs', t.c.muted)}>{[d.course, d.kind, `${formatShort(d.due)}${d.time ? ' ' + d.time : ''}`, d.remind ? `🔔 ${d.remind.slice(8, 10)}.${d.remind.slice(5, 7)} ${d.remind.slice(11)}` : ''].filter(Boolean).join(' · ')}</Text>
            </View>
            {!d.done ? <Text style={[tx(t, 'sm', col), { fontWeight: '700' }]}>{leftLabel(d.due, today)}</Text> : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 14, marginTop: 6 }}>
            <Pressable onPress={() => { void cancelReminder(d.notifId); update((s) => ({ ...s, deadlines: s.deadlines.map((x) => (x.id === d.id ? { ...x, done: !x.done, notifId: null } : x)) })); }}>
              <Text style={tx(t, 'sm', t.c.accent)}>{d.done ? 'Geri al' : '✓ Teslim edildi'}</Text>
            </Pressable>
            {!d.done ? (
              <Pressable onPress={() => {
                let msg = 'Teslimden önce boş saat bulunamadı.';
                update((s) => { const r = addStudyFor(s, d, today); if (!r) return s; msg = `${formatShort(r.date)} ${r.time}'e 75 dk çalışma bloğu eklendi.`; return r.store; });
                Alert.alert('Çalışma bloğu', msg);
              }}><Text style={tx(t, 'sm', t.c.accent)}>+ Çalışma bloğu</Text></Pressable>
            ) : null}
            <Pressable onPress={() => { void cancelReminder(d.notifId); update((s) => ({ ...s, deadlines: s.deadlines.filter((x) => x.id !== d.id) })); }}>
              <Text style={tx(t, 'sm', t.c.muted)}>Sil</Text>
            </Pressable>
          </View>
        </View>
      );
    };
    return (
      <>
        {late.length ? <Text style={tx(t, 'xs', '#dc2626')}>GECİKEN</Text> : null}
        {late.map(row)}
        {list.length ? <Text style={tx(t, 'xs', t.c.muted)}>YAKLAŞAN</Text> : <Text style={tx(t, 'sm', t.c.muted)}>Yaklaşan teslim yok.</Text>}
        {list.map(row)}
        <View style={{ padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.c.surface, gap: 6 }}>
          <Text style={[tx(t, 'base'), { fontWeight: '600' }]}>Yeni teslim</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{KINDS.map((k) => <Chip key={k} label={k} on={kind === k} onPress={() => setKind(k)} />)}</View>
          <TextInput value={title} onChangeText={setTitle} placeholder="Başlık (ör. 3. ödev, laboratuvar raporu)" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t)]} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {courses.map((c) => <Chip key={c} label={c} on={course === c} onPress={() => setCourse(course === c ? '' : c)} />)}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput value={due} onChangeText={setDue} placeholder="YYYY-AA-GG" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t), { flex: 1 }]} />
            <TextInput value={time} onChangeText={setTime} placeholder="saat (ops.)" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t), { width: 110 }]} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {[1, 3, 7, 14].map((n) => <Chip key={n} label={n === 1 ? 'yarın' : `${n} gün`} on={due === addDays(today, n)} onPress={() => setDue(addDays(today, n))} />)}
          </View>
          <Text style={tx(t, 'xs', t.c.muted)}>HATIRLATMA</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {(['1 gün önce 19:00', '2 gün önce 19:00', 'aynı gün 08:00'] as const).map((l, i) => <Chip key={l} label={l} on={rem === i} onPress={() => setRem(i as 0 | 1 | 2)} />)}
          </View>
          <Button label="Ekle" icon="add" disabled={!title.trim() || !isValidISO(due) || !okTime} onPress={() => void add()} />
          <Text style={tx(t, 'xs', t.c.muted)}>Seçtiğin zamanda hatırlatma gelir (Claude'un eklediği teslimlerde de). "+ Çalışma bloğu" teslimden önceki ilk boş saate 75 dk blok ekler.</Text>
        </View>
        {done.length ? <Pressable onPress={() => setShowDone(!showDone)}><Text style={tx(t, 'sm', t.c.muted)}>{showDone ? '▾' : '▸'} Teslim edilenler ({done.length})</Text></Pressable> : null}
        {showDone ? done.map(row) : null}
      </>
    );
  }

function Grades({ courses }: { courses: string[] }) {
  const t = useTheme();
  const { store, update } = useStore();
  const today = todayISO();
    const g = gpa(store.grades);
    const set = (id: string, f: (c: CourseGrade) => CourseGrade) => update((s) => ({ ...s, grades: s.grades.map((c) => (c.id === id ? f(c) : c)) }));
    const num = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : null; };
    return (
      <>
        <View style={{ padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.c.surface }}>
          <Text style={tx(t, 'xs', t.c.muted)}>DÖNEM ORTALAMASI (4'LÜK)</Text>
          <Text style={[tx(t, 'xl'), { fontWeight: '800' }]}>{g.gpa === null ? '—' : g.gpa.toFixed(2)}</Text>
          <Text style={tx(t, 'xs', t.c.muted)}>{g.credits ? `${g.credits} kredi hesaba katıldı (bütün notu girilmiş dersler)` : 'Bütün notları girilen dersler hesaba katılır.'} Harf tablosu: AA≥90 · BA≥85 · BB≥80 · CB≥75 · CC≥70 · DC≥65 · DD≥60 · FD≥50 (üniversiteye göre değişebilir).</Text>
        </View>
        {!store.grades.length ? (
          <Button label="Programımdaki dersleri ekle" icon="school-outline" onPress={() => {
            const p = parseProgram(MY_PROGRAM);
            const keys = new Set<string>();
            const list = [...p.retake.map((r) => newCourse(r, true)), ...p.courses.map((c) => newCourse(c))].filter((c) => { const k = c.name.toLocaleLowerCase('tr'); if (keys.has(k)) return false; keys.add(k); return true; });
            update((s) => ({ ...s, grades: list }));
          }} />
        ) : null}
        {store.grades.map((c) => {
          const a = courseAvg(c);
          const L = a.avg === null ? null : letterOf(a.avg);
          return (
            <View key={c.id} style={{ padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.c.surface, gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={[tx(t, 'base'), { fontWeight: '700', flex: 1 }]}>{c.retake ? '↺ ' : ''}{c.name}</Text>
                <Pressable onPress={() => set(c.id, (x) => ({ ...x, credit: Math.max(1, x.credit - 1) }))}><Text style={tx(t, 'base', t.c.muted)}>−</Text></Pressable>
                <Text style={tx(t, 'sm')}>{c.credit} kr</Text>
                <Pressable onPress={() => set(c.id, (x) => ({ ...x, credit: Math.min(15, x.credit + 1) }))}><Text style={tx(t, 'base', t.c.muted)}>+</Text></Pressable>
              </View>
              {c.items.map((it, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TextInput value={it.name} onChangeText={(v) => set(c.id, (x) => ({ ...x, items: x.items.map((y, j) => (j === i ? { ...y, name: v } : y)) }))} style={[tx(t, 'sm'), inputStyle(t), { flex: 1 }]} />
                  <TextInput value={String(it.weight)} keyboardType="numeric" onChangeText={(v) => set(c.id, (x) => ({ ...x, items: x.items.map((y, j) => (j === i ? { ...y, weight: num(v) ?? 0 } : y)) }))} style={[tx(t, 'sm'), inputStyle(t), { width: 56 }]} />
                  <Text style={tx(t, 'xs', t.c.muted)}>%</Text>
                  <TextInput value={it.score === null ? '' : String(it.score)} placeholder="puan" placeholderTextColor={t.c.muted} keyboardType="numeric"
                    onChangeText={(v) => set(c.id, (x) => ({ ...x, items: x.items.map((y, j) => (j === i ? { ...y, score: v.trim() ? num(v) : null } : y)) }))} style={[tx(t, 'sm'), inputStyle(t), { width: 70 }]} />
                  <Pressable onPress={() => set(c.id, (x) => ({ ...x, items: x.items.filter((_, j) => j !== i) }))}><Icon name="close" size={16} /></Pressable>
                </View>
              ))}
              {a.total !== 100 ? <Text style={tx(t, 'xs', '#d97706')}>Ağırlıkların toplamı %{a.total} (100 olmalı)</Text> : null}
              <Text style={tx(t, 'sm', L ? (L.point >= 2 ? t.c.accent : L.point >= 1 ? '#d97706' : '#dc2626') : t.c.muted)}>
                {L && a.avg !== null ? `Ortalama ${a.avg.toFixed(1)} → ${L.letter} (${L.point.toFixed(1)})`
                  : `Şu ana kadar ${a.partial.toFixed(1)} puan topladın · ` + [['DD', 60], ['CC', 70], ['BB', 80]].map(([l, v]) => {
                    const n = needFor(c, v as number); return `${l} için ${n === null ? '—' : n > 100 ? 'imkânsız' : n}`;
                  }).join(' · ') + ' (kalan kalemden)'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 16 }}>
                <Pressable onPress={() => set(c.id, (x) => ({ ...x, items: [...x.items, { name: x.items.length ? 'Ödev' : 'Vize', weight: 0, score: null }] }))}><Text style={tx(t, 'sm', t.c.accent)}>+ Kalem</Text></Pressable>
                <Pressable onPress={() => set(c.id, (x) => ({ ...x, retake: !x.retake }))}><Text style={tx(t, 'sm', t.c.muted)}>{c.retake ? 'Alttan değil' : 'Alttan'}</Text></Pressable>
                <Pressable onPress={() => Alert.alert('Dersi sil', c.name, [{ text: 'Vazgeç' }, { text: 'Sil', style: 'destructive', onPress: () => update((s) => ({ ...s, grades: s.grades.filter((x) => x.id !== c.id) })) }])}><Text style={tx(t, 'sm', t.c.muted)}>Sil</Text></Pressable>
              </View>
            </View>
          );
        })}
        <AddCourse courses={courses.filter((c) => !store.grades.some((g) => g.name === c))} />
      </>
    );
  }

function AddCourse({ courses }: { courses: string[] }) {
  const t = useTheme();
  const { update } = useStore();
    const [name, setName] = useState('');
    return (
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TextInput value={name} onChangeText={setName} placeholder={courses[0] ? `Ders adı (ör. ${courses[0]})` : 'Ders adı'} placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t), { flex: 1 }]} />
        <Button label="Ekle" variant="secondary" disabled={!name.trim()} onPress={() => { update((s) => ({ ...s, grades: [...s.grades, newCourse(name.trim())] })); setName(''); }} />
      </View>
    );
  }
