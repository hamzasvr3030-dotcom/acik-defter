// Ders programından plan (dersler + takım çalışması + çalışma blokları) ve ekosistem özeti.

import React, { useEffect, useMemo, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { DAYS_SHORT, ISODate, todayISO } from '../lib/dates';
import { Note, Store, addEntry, newId, saveNote } from '../lib/model';
import { applyProgram, buildStudy, hm, parseProgram, parseTeam } from '../lib/program';
import { useNav } from '../nav';
import { useStore } from '../store';
import { tx, useTheme } from '../theme';
import { Button, Icon, IconName, Screen, TopBar } from '../ui';
import { EcoLine, ecoToday } from '../lib/ecosync';
import { CourseStat, weekStats } from '../lib/study';
import { leftLabel, upcoming } from '../lib/school';
import { useNav as useNav2 } from '../nav';
import { inputStyle } from './Defter2';

export const MY_PROGRAM = `🔴 PAZARTESİ
13:00–13:50 → Dinamik + Akışkanlar Mekaniği-I
14:00–14:50 → Akışkanlar Mekaniği-I + Dinamik
15:00–15:50 → Mühendislik Ekonomisi
16:00–16:50 → Mühendislik Ekonomisi
🟠 SALI
15:00–15:50 → Dinamik
16:00–16:50 → Dinamik
🟢 ÇARŞAMBA
09:00–09:50 → Mukavemet-I + Isı Transferi
10:00–10:50 → Isı Transferi + Mukavemet-I
11:00–11:50 → Isı Transferi + Mukavemet-I
13:00–13:50 → Makine Elemanları-I
14:00–14:50 → Makine Elemanları-I
15:00–15:50 → Makine Elemanları-I
🔵 PERŞEMBE
09:00–09:50 → Isıtma Havalandırma + Malzeme-I
10:00–10:50 → Malzeme-I + Isıtma Havalandırma
11:00–11:50 → Malzeme-I + Isıtma Havalandırma
13:00–13:50 → Termodinamik-I + İş Sağlığı ve Güvenliği-I
14:00–14:50 → Termodinamik-I + İş Sağlığı ve Güvenliği-I
15:00–15:50 → Termodinamik-I
🟣 CUMA
09:00–09:50 → Mekanizma Tekniği
10:00–10:50 → Mekanizma Tekniği
11:00–11:50 → Mekanizma Tekniği

🎯 Alttan dersler
1. Dinamik
2. Mukavemet-I
3. Termodinamik-I
4. Malzeme-I`;

/** Hazır programı (dersler, takım, çalışma) bugünden başlayarak kurar. */
export function seedMyProgram(s: Store): { store: Store; n: number } {
  const p = parseProgram(MY_PROGRAM);
  const tm = parseTeam('Pzt-Cum 18:00-19:45, Cmt 10:00-13:00');
  const r = applyProgram(s, todayISO(), p, tm, buildStudy(p, tm),
    { classes: '2027-01-09' as ISODate, team: '2027-03-21' as ISODate, study: '2027-01-24' as ISODate },
    [['2027-01-11' as ISODate, '2027-01-24' as ISODate]]);
  return { store: { ...r.store, settings: { ...r.store.settings, programSeeded: true } }, n: r.classes + r.team + r.study };
}

const okDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

const durTxt = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} sa${m % 60 ? ' ' + (m % 60) + ' dk' : ''}` : `${m} dk`);

/** Bu haftanın ders ders çalışma tablosu. */
export function WeekStudy({ date, compact }: { date: ISODate; compact?: boolean }) {
  const t = useTheme();
  const { store } = useStore();
  const w = useMemo(() => weekStats(store, date, store.settings.firstDayOfWeek), [store, date]);
  if (!w.total) return null;
  const bar = (c: CourseStat) => (
    <View key={c.course} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingVertical: 2 }}>
      <Text style={[tx(t, 'sm'), { width: 150 }]} numberOfLines={1}>{c.course}</Text>
      <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: t.c.raised, overflow: 'hidden' }}>
        <View style={{ width: `${Math.round((c.done / c.total) * 100)}%`, height: 8, backgroundColor: t.c.accent }} />
      </View>
      <Text style={[tx(t, 'xs', t.c.muted), { width: 40, textAlign: 'right' }]}>{c.done}/{c.total}</Text>
    </View>
  );
  if (compact) return <Text style={tx(t, 'sm')}><Text style={{ fontWeight: '600' }}>Çalışma</Text>  bu hafta {w.done}/{w.total} blok · {durTxt(w.minutes)}</Text>;
  return (
    <View style={{ padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.c.surface, gap: 4 }}>
      <Text style={[tx(t, 'base'), { fontWeight: '600' }]}>Bu hafta: {w.done}/{w.total} blok · {durTxt(w.minutes)}</Text>
      <Text style={tx(t, 'xs', t.c.muted)}>Rota ya da Seyir'de bloğun yarısından fazlası odaklanınca kendiliğinden işaretlenir; elle de işaretleyebilirsin.</Text>
      {w.list.map(bar)}
    </View>
  );
}

export function ProgramScreen() {
  const t = useTheme();
  const nav = useNav();
  const { update } = useStore();
  const [text, setText] = useState(MY_PROGRAM);
  const [team, setTeam] = useState('Pzt-Cum 18:00-19:45, Cmt 10:00-13:00');
  const [classUntil, setClassUntil] = useState('2027-01-09');
  const [studyUntil, setStudyUntil] = useState('2027-01-24');
  const [teamUntil, setTeamUntil] = useState('2027-03-21');
  const [pause, setPause] = useState('2027-01-11 2027-01-24');
  const p = useMemo(() => parseProgram(text), [text]);
  const tm = useMemo(() => parseTeam(team), [team]);
  const study = useMemo(() => buildStudy(p, tm), [p, tm]);
  const days = [1, 2, 3, 4, 5, 6, 0];
  const pauseRange = ((): [ISODate, ISODate][] => {
    const m = /(\d{4}-\d{2}-\d{2})\D+(\d{4}-\d{2}-\d{2})/.exec(pause);
    return m ? [[m[1] as ISODate, m[2] as ISODate]] : [];
  })();
  const row = (k: string, s: { start: number; end: number; title: string }, color: string) => (
    <View key={k} style={{ flexDirection: 'row', gap: t.space[2], paddingVertical: 2 }}>
      <Text style={[tx(t, 'sm', t.c.muted), { width: 92 }]}>{hm(s.start)}–{hm(s.end)}</Text>
      <View style={{ width: 4, borderRadius: 2, backgroundColor: color }} />
      <Text style={[tx(t, 'sm'), { flex: 1 }]}>{s.title}</Text>
    </View>
  );
  const dateInput = (label: string, v: string, set: (x: string) => void) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
      <Text style={[tx(t, 'sm'), { flex: 1 }]}>{label}</Text>
      <TextInput value={v} onChangeText={set} maxLength={10} placeholder="2027-01-09" placeholderTextColor={t.c.muted}
        style={[tx(t, 'base'), inputStyle(t), { width: 130, borderColor: okDate(v) ? t.c.borderInput : t.c.danger }]} />
    </View>
  );
  return (
    <Screen>
      <TopBar title="Ders programı → plan" onBack={nav.pop} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: t.space[4], gap: t.space[2], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
        <WeekStudy date={todayISO()} />
        <Text style={tx(t, 'sm', t.c.muted)}>Programı buraya yapıştır (gün başlıkları ve "13:00–13:50 → Ders" satırları). "Alttan dersler" listesindekilere haftada 3 çalışma bloğu, diğerlerine 1–2 blok boş saatlere yerleşir.</Text>
        <TextInput value={text} onChangeText={setText} multiline style={[tx(t, 'sm'), inputStyle(t), { minHeight: 160, textAlignVertical: 'top' }]} />
        <Text style={tx(t, 'xs', t.c.muted)}>TAKIM ÇALIŞMASI</Text>
        <TextInput value={team} onChangeText={setTeam} placeholder="Pzt-Cum 18:00-19:45, Cmt 10:00-13:00" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t)]} />
        {dateInput('Dersler şu güne kadar', classUntil, setClassUntil)}
        {dateInput('Çalışma blokları şu güne kadar', studyUntil, setStudyUntil)}
        {dateInput('Takım çalışması şu güne kadar', teamUntil, setTeamUntil)}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Text style={[tx(t, 'sm'), { flex: 1 }]}>Takım arası (final haftaları)</Text>
          <TextInput value={pause} onChangeText={setPause} style={[tx(t, 'sm'), inputStyle(t), { width: 190 }]} />
        </View>
        <Text style={tx(t, 'xs', t.c.muted)}>ÖN İZLEME · {p.classes.length} ders bloğu · {tm.length} takım · {study.length} çalışma</Text>
        {p.retake.length ? <Text style={tx(t, 'sm', t.c.accent)}>Alttan: {p.retake.join(', ')}</Text> : null}
        {days.map((wd) => {
          const all = [
            ...p.classes.filter((c) => c.weekday === wd).map((c) => ({ ...c, col: '#2f4b8f' })),
            ...tm.filter((c) => c.weekday === wd).map((c) => ({ ...c, col: '#3f7d4e' })),
            ...study.filter((c) => c.weekday === wd).map((c) => ({ ...c, col: c.title.includes('Alttan') ? '#c2410c' : '#a16207' })),
          ].sort((a, b) => a.start - b.start);
          if (!all.length) return null;
          return (
            <View key={wd} style={{ padding: t.space[2], borderRadius: t.radius.md, backgroundColor: t.c.surface }}>
              <Text style={[tx(t, 'base'), { fontWeight: '600', marginBottom: 4 }]}>{DAYS_SHORT[wd]}</Text>
              {all.map((s, i) => row(`${wd}-${i}`, s, s.col))}
            </View>
          );
        })}
        <Button label="Plana yerleştir" icon="checkmark" disabled={!p.classes.length || ![classUntil, studyUntil, teamUntil].every(okDate)}
          onPress={() => {
            let r = { classes: 0, team: 0, study: 0 };
            update((s) => {
              const out = applyProgram(s, todayISO(), p, tm, study,
                { classes: classUntil as ISODate, team: teamUntil as ISODate, study: studyUntil as ISODate }, pauseRange);
              r = out; return { ...out.store, settings: { ...out.store.settings, programSeeded: true } };
            });
            Alert.alert('Plan kuruldu', `${r.classes} ders, ${r.team} takım çalışması ve ${r.study} çalışma bloğu her hafta tekrar edecek. Her birinden 10 dk önce hatırlatma gelir. Ayarlar > Tekrarlar'dan düzenleyebilirsin.`);
            nav.pop();
          }} />
      </ScrollView>
    </Screen>
  );
}

// ---------------- Ekosistem özeti (Bugün sayfası) ----------------

export function EcoCard({ date }: { date: ISODate }) {
  const t = useTheme();
  const [lines, setLines] = useState<EcoLine[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => void ecoToday(date).then((l) => { if (alive) setLines(l); }).catch(() => {});
    load();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') load(); });
    const iv = setInterval(load, 60_000);
    return () => { alive = false; sub.remove(); clearInterval(iv); };
  }, [date]);
  const { store } = useStore();
  const nav2 = useNav2();
  const hasStudy = store.recurrences.some((r) => r.text.includes('📚'));
  const dls = upcoming(store, date, 7).slice(0, 3);
  if (!lines.length && !hasStudy && !dls.length) return null;
  return (
    <View style={{ marginHorizontal: t.space[4], marginBottom: t.space[2], padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.c.surface, gap: 4 }}>
      {lines.map((l) => (
        <View key={l.app} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Icon name={l.icon as IconName} size={16} />
          <Text style={[tx(t, 'sm'), { flex: 1 }]} numberOfLines={2}><Text style={{ fontWeight: '600' }}>{l.app}</Text>  {l.text}</Text>
        </View>
      ))}
      {dls.map((d) => (
        <Pressable key={d.id} onPress={() => nav2.push({ name: 'school' })} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Icon name={d.kind === 'sınav' ? 'document-text-outline' : 'flag-outline'} size={16} />
          <Text style={[tx(t, 'sm'), { flex: 1 }]} numberOfLines={1}><Text style={{ fontWeight: '600' }}>{leftLabel(d.due, date)}</Text>  {d.course ? d.course + ' – ' : ''}{d.title} ({d.kind})</Text>
        </Pressable>
      ))}
      {hasStudy ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Icon name="school-outline" size={16} />
          <View style={{ flex: 1 }}><WeekStudy date={date} compact /></View>
        </View>
      ) : null}
    </View>
  );
}
