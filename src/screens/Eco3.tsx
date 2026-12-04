// Ders programından plan (dersler + takım çalışması + çalışma blokları) ve Wikipedia araması.

import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { DAYS_SHORT, ISODate, todayISO } from '../lib/dates';
import { Note, addEntry, newId, saveNote } from '../lib/model';
import { applyProgram, buildStudy, hm, parseProgram, parseTeam } from '../lib/program';
import { useNav } from '../nav';
import { useStore } from '../store';
import { tx, useTheme } from '../theme';
import { Button, Icon, IconName, Screen, TopBar } from '../ui';
import { EcoLine, ecoToday } from '../lib/ecosync';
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

const okDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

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
              r = out; return out.store;
            });
            Alert.alert('Plan kuruldu', `${r.classes} ders, ${r.team} takım çalışması ve ${r.study} çalışma bloğu her hafta tekrar edecek. Her birinden 10 dk önce hatırlatma gelir. Ayarlar > Tekrarlar'dan düzenleyebilirsin.`);
            nav.pop();
          }} />
      </ScrollView>
    </Screen>
  );
}

// ---------------- Wikipedia ----------------

interface WikiHit { title: string; desc: string; url: string }
interface WikiPage { title: string; extract: string; url: string }

const UA = { 'Api-User-Agent': 'AcikDefter/2.2 (Android planner)' };

async function wikiSearch(q: string, lang: string): Promise<WikiHit[]> {
  const u = `https://${lang}.wikipedia.org/w/api.php?action=opensearch&format=json&limit=12&namespace=0&search=${encodeURIComponent(q)}`;
  const r = await fetch(u, { headers: UA });
  const j = (await r.json()) as [string, string[], string[], string[]];
  return j[1].map((title, i) => ({ title, desc: j[2]?.[i] ?? '', url: j[3]?.[i] ?? '' }));
}

async function wikiPage(title: string, lang: string): Promise<WikiPage> {
  const u = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&prop=extracts&explaintext=1&exsectionformat=plain&redirects=1&titles=${encodeURIComponent(title)}`;
  const r = await fetch(u, { headers: UA });
  const j = await r.json() as { query?: { pages?: Record<string, { title: string; extract?: string }> } };
  const pg = Object.values(j.query?.pages ?? {})[0];
  const text = (pg?.extract ?? '').replace(/\n{3,}/g, '\n\n').trim();
  return { title: pg?.title ?? title, extract: text, url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent((pg?.title ?? title).replace(/ /g, '_'))}` };
}

/** İlk paragraf(lar): not için kısa özet. */
const lead = (s: string, max = 1200) => {
  const paras = s.split(/\n\s*\n/);
  let out = '';
  for (const p of paras) { if ((out + p).length > max && out) break; out += (out ? '\n\n' : '') + p; }
  return out.slice(0, max * 2);
};

export function WikiScreen({ initial }: { initial?: string }) {
  const t = useTheme();
  const nav = useNav();
  const { update } = useStore();
  const [q, setQ] = useState(initial ?? '');
  const [lang, setLang] = useState<'tr' | 'en'>('tr');
  const [hits, setHits] = useState<WikiHit[]>([]);
  const [page, setPage] = useState<WikiPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [full, setFull] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch { Alert.alert('Bağlantı yok', 'Wikipedia\'ya ulaşılamadı. İnternet bağlantını kontrol et.'); }
    setBusy(false);
  };
  const find = () => q.trim() && run(async () => { setPage(null); setHits(await wikiSearch(q.trim(), lang)); });
  const open = (title: string) => run(async () => { setFull(false); setPage(await wikiPage(title, lang)); });
  const toNote = () => {
    if (!page) return;
    const note: Note = { id: newId(), title: page.title, body: `${lead(page.extract)}\n\nKaynak: ${page.url}`, kind: 'note', updatedAt: Date.now() };
    update((s) => saveNote(s, note));
    nav.push({ name: 'note', id: note.id });
  };
  const toToday = () => {
    if (!page) return;
    update((s) => addEntry(s, todayISO(), `📖 ${page.title}: ${lead(page.extract, 220).split('\n')[0]}`, Date.now()));
    Alert.alert('Bugüne eklendi', page.title);
  };
  return (
    <Screen>
      <TopBar title="Wikipedia" onBack={nav.pop} />
      <View style={{ paddingHorizontal: t.space[4], gap: t.space[2] }}>
        <View style={{ flexDirection: 'row', gap: t.space[2] }}>
          <TextInput value={q} onChangeText={setQ} onSubmitEditing={find} returnKeyType="search" autoFocus={!initial}
            placeholder="Ara (ör. Bernoulli denklemi)" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t), { flex: 1 }]} />
          <Pressable onPress={() => setLang(lang === 'tr' ? 'en' : 'tr')} accessibilityLabel="Dil"
            style={{ justifyContent: 'center', paddingHorizontal: t.space[3], borderRadius: t.radius.md, backgroundColor: t.c.surface }}>
            <Text style={tx(t, 'base', t.c.accent)}>{lang.toUpperCase()}</Text>
          </Pressable>
        </View>
        <Button label="Ara" icon="search" onPress={find} disabled={!q.trim() || busy} />
      </View>
      {busy ? <ActivityIndicator style={{ marginTop: t.space[4] }} color={t.c.accent} /> : null}
      <ScrollView contentContainerStyle={{ padding: t.space[4], gap: t.space[2], paddingBottom: t.space[7] }}>
        {page ? (
          <>
            <Text style={[tx(t, 'xl'), { fontWeight: '700' }]}>{page.title}</Text>
            <Text style={[tx(t, 'base'), { lineHeight: 24 }]}>{full ? page.extract : lead(page.extract)}</Text>
            {page.extract.length > lead(page.extract).length && !full ? <Button label="Devamını oku" variant="secondary" icon="chevron-down" onPress={() => setFull(true)} /> : null}
            <Button label="Not olarak kaydet" icon="document-text-outline" onPress={toNote} />
            <Button label="Bugünün sayfasına ekle" variant="secondary" icon="today-outline" onPress={toToday} />
            <Button label="Tarayıcıda aç" variant="secondary" icon="open-outline" onPress={() => void Linking.openURL(page.url)} />
            <Button label="Sonuçlara dön" variant="secondary" icon="chevron-back" onPress={() => setPage(null)} />
            <Text style={tx(t, 'xs', t.c.muted)}>Metin Wikipedia'dan, CC BY-SA 4.0 lisansıyla.</Text>
          </>
        ) : hits.map((h) => (
          <Pressable key={h.title} onPress={() => open(h.title)} style={{ padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.c.surface }}>
            <Text style={tx(t, 'base')}>{h.title}</Text>
            {h.desc ? <Text style={tx(t, 'sm', t.c.muted)} numberOfLines={2}>{h.desc}</Text> : null}
          </Pressable>
        ))}
        {!page && !hits.length && !busy ? <Text style={tx(t, 'sm', t.c.muted)}>Bir kavram ara; özetini nota ya da günün sayfasına ekleyebilirsin.</Text> : null}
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
  if (!lines.length) return null;
  return (
    <View style={{ marginHorizontal: t.space[4], marginBottom: t.space[2], padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.c.surface, gap: 4 }}>
      {lines.map((l) => (
        <View key={l.app} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Icon name={l.icon as IconName} size={16} />
          <Text style={[tx(t, 'sm'), { flex: 1 }]} numberOfLines={2}><Text style={{ fontWeight: '600' }}>{l.app}</Text>  {l.text}</Text>
        </View>
      ))}
    </View>
  );
}
