// Açık Defter 2.0 ekranları ve parçaları: kâğıt dokusu, öncelik kutusu, çıkartma ve
// el yazısı katmanı, yıl görünümü, önemli günler, haftalık değerlendirme, kategoriler,
// şablonlar, ay kapağı, doğal dil ön izlemesi ve gün saat ızgarası.

import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Image, PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import Svg, { Circle, Defs, Line, Path, Pattern, Rect } from 'react-native-svg';
import { MonthGrid } from '../components/MonthGrid';
import {
  DAYS, DAYS_SHORT, ISODate, MONTHS, addDays, dayOfWeek, daysInMonth, formatLong, formatShort,
  monthGrid, parts, toISO, todayISO, weekDates, weekKey,
} from '../lib/dates';
import {
  CAT_COLORS, Exam, Lesson, QUOTES, STICKERS, WASHI, addHabit, addInk, addSticker, applyExamWeek,
  applyTimetable, carryOver, catColor, deleteCategory, deleteImportant, importantOn, monthKey,
  removeHabit, removeSticker, saveCategory, saveImportant, setPriorities, setReview, skipWeek,
  toggleHabit, undoInk, updateSticker, upcomingImportant, weekSummary,
} from '../lib/defter';
import { Item, RULE_LABEL, Sticker, datesWithItems, newId } from '../lib/model';
import { nushaExams, nushaReady } from '../lib/ecosync';
import type { Parsed } from '../lib/nl';
import { useNav } from '../nav';
import { useStore } from '../store';
import { Theme, tx, useTheme } from '../theme';
import {
  Button, Checkbox, EmptyState, Icon, IconButton, OptionRow, Screen, SectionTitle, SettingRow, Sheet, TopBar,
} from '../ui';

const two = (n: number) => (n < 10 ? '0' + n : '' + n);
let patSeq = 0;

// ---------------- Kâğıt ----------------

/** Noktalı ya da kareli kâğıt deseni; çizgili kâğıtta satır çizgilerini RuledRows çizer. */
export function PaperPattern({ w, h, rh }: { w: number; h: number; rh: number }) {
  const t = useTheme();
  const id = useMemo(() => 'pp' + ++patSeq, []);
  if (t.paper === 'lined' || t.paper === 'plain' || w <= 0 || h <= 0) return null;
  const col = t.c.border;
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id={id} width={rh} height={rh} patternUnits="userSpaceOnUse">
          {t.paper === 'dotted' ? (
            <Circle cx={rh / 2} cy={rh - 1} r={1.2} fill={col} />
          ) : (
            <>
              <Line x1={0} y1={rh - 0.5} x2={rh} y2={rh - 0.5} stroke={col} strokeWidth={0.8} />
              <Line x1={rh - 0.5} y1={0} x2={rh - 0.5} y2={rh} stroke={col} strokeWidth={0.8} />
            </>
          )}
        </Pattern>
      </Defs>
      <Rect x={0} y={0} width={w} height={h} fill={`url(#${id})`} />
    </Svg>
  );
}

/** Defter sırtı: iki sütun arasındaki yumuşak gölge. */
export function Spine() {
  const t = useTheme();
  const a = t.dark ? '33' : '14';
  return (
    <View style={{ width: 10, flexDirection: 'row' }} pointerEvents="none">
      <View style={{ flex: 1, backgroundColor: '#000000' + (t.dark ? '18' : '08') }} />
      <View style={{ width: StyleSheet.hairlineWidth, backgroundColor: t.c.border }} />
      <View style={{ flex: 1, backgroundColor: '#000000' + a }} />
    </View>
  );
}

// ---------------- Öncelikler ----------------

export function PrioritiesBox({ wk }: { wk: ISODate }) {
  const t = useTheme();
  const { store, update } = useStore();
  const list = store.priorities[wk] ?? [];
  const filled = list.filter((p) => p.text.trim());
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(['', '', '']);
  const [done, setDone] = useState([false, false, false]);
  const edit = () => {
    setDraft([0, 1, 2].map((i) => list[i]?.text ?? ''));
    setDone([0, 1, 2].map((i) => list[i]?.done ?? false));
    setOpen(true);
  };
  return (
    <>
      <Pressable
        onPress={edit}
        accessibilityRole="button"
        accessibilityLabel={filled.length ? `Bu haftanın öncelikleri: ${filled.map((p) => p.text).join(', ')}` : 'Bu haftanın 3 önceliğini yaz'}
        style={({ pressed }) => ({
          marginHorizontal: t.space[3], marginBottom: t.space[2], paddingHorizontal: t.space[3], paddingVertical: t.space[2],
          borderRadius: t.radius.md, borderWidth: 1, borderColor: t.c.accent + '55', backgroundColor: pressed ? t.c.surface : t.c.accent + '0c',
        })}
      >
        <Text style={[tx(t, 'xs', t.c.accent), { letterSpacing: 0.8, fontWeight: '700' }]}>BU HAFTANIN 3 ÖNCELİĞİ</Text>
        {filled.length === 0 ? (
          <Text style={[tx(t, 'sm', t.c.muted), { fontFamily: t.hand }]}>Dokun ve bu haftanın en önemli üç işini yaz…</Text>
        ) : (
          filled.map((p, i) => (
            <Text key={i} numberOfLines={1} style={[tx(t, 'sm', p.done ? t.c.muted : t.c.text), { fontFamily: t.hand, textDecorationLine: p.done ? 'line-through' : 'none' }]}>
              {i + 1}. {p.text}
            </Text>
          ))
        )}
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Bu haftanın 3 önceliği">
        <View style={{ paddingHorizontal: t.space[4], gap: t.space[2], paddingBottom: t.space[3] }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
              <Checkbox checked={done[i]} label={`${i + 1}. öncelik tamam`} onPress={() => setDone(done.map((d, j) => (j === i ? !d : d)))} />
              <TextInput
                value={draft[i]}
                onChangeText={(v) => setDraft(draft.map((d, j) => (j === i ? v : d)))}
                placeholder={`${i + 1}. öncelik`}
                placeholderTextColor={t.c.muted}
                maxLength={120}
                style={[tx(t, 'base'), inputStyle(t), { flex: 1, fontFamily: t.hand }]}
              />
            </View>
          ))}
          <Button label="Kaydet" onPress={() => { update((s) => setPriorities(s, wk, draft.map((x, i) => ({ text: x, done: done[i] })))); setOpen(false); }} />
        </View>
      </Sheet>
    </>
  );
}

export function inputStyle(t: Theme) {
  return {
    minHeight: t.size.touch, paddingHorizontal: t.space[3], paddingVertical: t.space[2], borderRadius: t.radius.md,
    borderWidth: 1, borderColor: t.c.borderInput, backgroundColor: t.c.raised, color: t.c.text,
  } as const;
}

// ---------------- Çıkartma ve el yazısı ----------------

function StickerView({ st, w, h, editing, wk }: { st: Sticker; w: number; h: number; editing: boolean; wk: ISODate }) {
  const { update } = useStore();
  const [pos, setPos] = useState({ x: st.x, y: st.y });
  const start = useRef({ x: st.x, y: st.y });
  const live = useRef({ w, h, pos });
  live.current = { w, h, pos };
  useEffect(() => setPos({ x: st.x, y: st.y }), [st.x, st.y]);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { start.current = live.current.pos; },
    onPanResponderMove: (_e, g) => {
      const { w: W, h: H } = live.current;
      setPos({ x: Math.min(0.95, Math.max(0, start.current.x + g.dx / W)), y: Math.min(0.95, Math.max(0, start.current.y + g.dy / H)) });
    },
    onPanResponderRelease: (_e, g) => {
      if (Math.abs(g.dx) < 4 && Math.abs(g.dy) < 4) {
        Alert.alert('Çıkartma', undefined, [
          { text: 'Döndür', onPress: () => update((s) => updateSticker(s, wk, st.id, { rot: (st.rot + 20) % 360 })) },
          { text: 'Kaldır', style: 'destructive', onPress: () => update((s) => removeSticker(s, wk, st.id)) },
          { text: 'Vazgeç', style: 'cancel' },
        ]);
        return;
      }
      const p = live.current.pos;
      update((s) => updateSticker(s, wk, st.id, { x: p.x, y: p.y }));
    },
  }), [st.id, st.rot, wk, update]);
  const body = st.kind === 'emoji'
    ? <Text style={{ fontSize: 34 }}>{st.value}</Text>
    : (
      <View style={{ width: 96, height: 24, backgroundColor: st.value + 'c8', opacity: 0.92, borderLeftWidth: 3, borderRightWidth: 3, borderStyle: 'dashed', borderColor: '#ffffff88' }}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 10, height: 4, backgroundColor: '#ffffff40' }} />
      </View>
    );
  return (
    <View
      {...(editing ? pan.panHandlers : {})}
      pointerEvents={editing ? 'auto' : 'none'}
      style={{ position: 'absolute', left: pos.x * w, top: pos.y * h, transform: [{ rotate: `${st.rot}deg` }], padding: 4,
        borderWidth: editing ? 1 : 0, borderColor: '#00000033', borderStyle: 'dashed', borderRadius: 6 }}
    >
      {body}
    </View>
  );
}

/** Hafta sayfasının üstündeki süs katmanı: çıkartmalar, washi bantlar ve parmakla yazı. */
export function DecorLayer({ wk, mode }: { wk: ISODate; mode: 'off' | 'stickers' | 'pen' }) {
  const t = useTheme();
  const { store, update } = useStore();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [cur, setCur] = useState('');
  const curRef = useRef('');
  const pen = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => { curRef.current = `M${e.nativeEvent.locationX.toFixed(1)} ${e.nativeEvent.locationY.toFixed(1)}`; setCur(curRef.current); },
    onPanResponderMove: (e) => { curRef.current += ` L${e.nativeEvent.locationX.toFixed(1)} ${e.nativeEvent.locationY.toFixed(1)}`; setCur(curRef.current); },
    onPanResponderRelease: () => {
      const d = curRef.current;
      if (d.includes('L')) update((s) => addInk(s, wk, { d, color: t.c.accent, w: 2.2 }));
      curRef.current = ''; setCur('');
    },
  }), [wk, t.c.accent, update]);
  const ink = store.ink[wk] ?? [];
  const stickers = store.stickers[wk] ?? [];
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents={mode === 'off' ? 'none' : 'box-none'}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      <View style={StyleSheet.absoluteFill} pointerEvents={mode === 'pen' ? 'auto' : 'none'} {...(mode === 'pen' ? pen.panHandlers : {})}>
        <Svg width={size.w} height={size.h}>
          {ink.map((s, i) => <Path key={i} d={s.d} stroke={s.color} strokeWidth={s.w} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
          {cur ? <Path d={cur} stroke={t.c.accent} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
        </Svg>
      </View>
      {size.w > 0 ? stickers.map((st) => <StickerView key={st.id} st={st} w={size.w} h={size.h} editing={mode === 'stickers'} wk={wk} />) : null}
    </View>
  );
}

export function DecorBar({ wk, mode, setMode }: { wk: ISODate; mode: 'off' | 'stickers' | 'pen'; setMode: (m: 'off' | 'stickers' | 'pen') => void }) {
  const t = useTheme();
  const { update } = useStore();
  const [pick, setPick] = useState(false);
  if (mode === 'off') return null;
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', backgroundColor: t.c.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.c.border }}>
        <IconButton name="happy-outline" label="Çıkartma ekle" color={mode === 'stickers' ? t.c.accent : t.c.muted} onPress={() => { setMode('stickers'); setPick(true); }} />
        <IconButton name="brush-outline" label="Kalemle yaz" color={mode === 'pen' ? t.c.accent : t.c.muted} onPress={() => setMode(mode === 'pen' ? 'stickers' : 'pen')} />
        <IconButton name="arrow-undo-outline" label="Son çizgiyi geri al" onPress={() => update((s) => undoInk(s, wk))} />
        <Text style={tx(t, 'xs', t.c.muted)}>{mode === 'pen' ? 'Parmağınla yaz' : 'Sürükle · dokun: döndür/kaldır'}</Text>
        <IconButton name="checkmark" label="Bitti" color={t.c.accent} onPress={() => setMode('off')} />
      </View>
      <Sheet visible={pick} onClose={() => setPick(false)} title="Çıkartma ve washi bant">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: t.space[3], gap: t.space[1] }}>
          {STICKERS.map((e) => (
            <Pressable key={e} accessibilityLabel={`${e} çıkartması`} onPress={() => { update((s) => addSticker(s, wk, 'emoji', e)); setPick(false); }}
              style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 30 }}>{e}</Text>
            </Pressable>
          ))}
        </View>
        <SectionTitle>Washi bant</SectionTitle>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: t.space[3], gap: t.space[2], paddingBottom: t.space[3] }}>
          {WASHI.map((c) => (
            <Pressable key={c} accessibilityLabel="Washi bant" onPress={() => { update((s) => addSticker(s, wk, 'washi', c)); setPick(false); }}
              style={{ width: 72, height: 22, backgroundColor: c, borderRadius: 2, transform: [{ rotate: '-4deg' }] }} />
          ))}
        </View>
      </Sheet>
    </>
  );
}

// ---------------- Doğal dil ön izlemesi ----------------

export function ParsedPreview({ p, catName }: { p: Parsed; catName: string | null }) {
  const t = useTheme();
  const bits = [
    `${DAYS[dayOfWeek(p.date)]} ${formatShort(p.date)}`, p.time, p.title,
    p.rule ? RULE_LABEL[p.rule] : null, p.remind !== null ? `⏰ ${p.remind === 0 ? 'tam saatinde' : p.remind + ' dk önce'}` : null,
    catName ? '#' + catName : null,
  ].filter(Boolean);
  return (
    <View style={{ marginHorizontal: t.space[3], marginBottom: t.space[2], padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.c.accent + '12', borderLeftWidth: 3, borderLeftColor: t.c.terra }}>
      <Text style={tx(t, 'xs', t.c.muted)}>ÖN İZLEME · Ekle'ye basınca böyle kaydedilir</Text>
      <Text style={[tx(t, 'base'), { fontFamily: t.hand }]}>{bits.join(' · ')}</Text>
    </View>
  );
}

// ---------------- Gün saat ızgarası ----------------

const HOUR_H = 56;
export function DayGrid({ date, items, onOpen, timeOf }: { date: ISODate; items: Item[]; onOpen: (i: Item) => void; timeOf: (i: Item) => number | null }) {
  const t = useTheme();
  const { store } = useStore();
  const timed = items.map((i) => ({ i, m: timeOf(i) })).filter((x): x is { i: Item; m: number } => x.m !== null);
  const untimed = items.filter((i) => timeOf(i) === null);
  const startH = Math.max(0, Math.min(7, ...timed.map((x) => Math.floor(x.m / 60))));
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(id); }, []);
  const isToday = date === todayISO();
  const nowM = now.getHours() * 60 + now.getMinutes();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    const target = isToday ? nowM : timed[0]?.m ?? 8 * 60;
    setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, ((target / 60) - startH - 1) * HOUR_H), animated: false }), 50);
  }, [date]);
  return (
    <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: t.space[7] * 3 }} keyboardShouldPersistTaps="handled">
      {untimed.length ? (
        <View style={{ paddingHorizontal: t.space[4], paddingVertical: t.space[2], gap: 2 }}>
          <Text style={tx(t, 'xs', t.c.muted)}>SAATSİZ</Text>
          {untimed.map((i) => (
            <Pressable key={i.key} onPress={() => onOpen(i)}>
              <Text style={[tx(t, 'base', i.isTask && i.done ? t.c.muted : t.c.text), { fontFamily: t.hand, textDecorationLine: i.isTask && i.done ? 'line-through' : 'none' }]}>
                {i.isTask ? (i.done ? '☑ ' : '☐ ') : '• '}{i.text}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={{ height: (24 - startH) * HOUR_H, marginLeft: t.space[2] }}>
        {Array.from({ length: 24 - startH }).map((_, k) => (
          <View key={k} style={{ position: 'absolute', top: k * HOUR_H, left: 0, right: 0, flexDirection: 'row' }}>
            <Text style={[tx(t, 'xs', t.c.muted), { width: 48 }]}>{two(startH + k)}:00</Text>
            <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: t.c.border, marginTop: 8 }} />
          </View>
        ))}
        {timed.map(({ i, m }, idx) => {
          const col = catColor(store, i.categoryId) ?? t.c.accent;
          const overlap = timed.filter((x) => Math.abs(x.m - m) < 50 && timed.indexOf(x) < idx).length;
          return (
            <Pressable key={i.key} onPress={() => onOpen(i)} accessibilityLabel={i.text}
              style={{ position: 'absolute', top: ((m / 60) - startH) * HOUR_H + 8, left: 52 + overlap * 18, right: t.space[3], height: HOUR_H * 0.85,
                borderRadius: t.radius.sm, backgroundColor: col + '22', borderLeftWidth: 4, borderLeftColor: col, paddingHorizontal: t.space[2], paddingVertical: 4 }}>
              <Text numberOfLines={1} style={[tx(t, 'base', i.isTask && i.done ? t.c.muted : t.c.text), { fontFamily: t.hand, textDecorationLine: i.isTask && i.done ? 'line-through' : 'none' }]}>
                {i.text.replace(/^\s*\d{1,2}[:.]\d{2}\s*/, '')}
              </Text>
              <Text style={tx(t, 'xs', t.c.muted)}>
                {two(Math.floor(m / 60))}:{two(m % 60)}{i.categoryId ? ' · ' + (store.categories.find((c) => c.id === i.categoryId)?.name ?? '') : ''}
              </Text>
            </Pressable>
          );
        })}
        {isToday && nowM / 60 >= startH ? (
          <View pointerEvents="none" style={{ position: 'absolute', top: ((nowM / 60) - startH) * HOUR_H + 8, left: 44, right: 0, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.c.terra }} />
            <View style={{ flex: 1, height: 2, backgroundColor: t.c.terra }} />
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

// ---------------- Yıl görünümü ----------------

export function YearScreen() {
  const t = useTheme();
  const nav = useNav();
  const { store } = useStore();
  const today = todayISO();
  const [y, setY] = useState(parts(nav.anchor).y);
  const [cat, setCat] = useState<string | null>(null);
  const data = useMemo(() => {
    const filled = new Set<ISODate>();
    const all: ISODate[] = [];
    for (let m = 1; m <= 12; m++) for (let d = 1; d <= daysInMonth(y, m); d++) all.push(toISO(y, m, d));
    if (cat) {
      store.entries.forEach((e) => { if (e.categoryId === cat && e.date.startsWith(String(y))) filled.add(e.date); });
    } else datesWithItems(store, all).forEach((d) => filled.add(d));
    const imp = new Set(all.filter((d) => importantOn(store, d).length > 0));
    return { filled, imp };
  }, [store, y, cat]);
  const up = useMemo(() => upcomingImportant(store, today).slice(0, 8), [store, today]);
  const first = store.settings.firstDayOfWeek;
  return (
    <Screen>
      <TopBar
        title="Yıl"
        onBack={nav.pop}
        right={<>
          <IconButton name="chevron-back" label="Önceki yıl" onPress={() => setY(y - 1)} />
          <IconButton name="chevron-forward" label="Sonraki yıl" onPress={() => setY(y + 1)} />
        </>}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: t.space[7] }}>
        <Text style={[tx(t, 'display', t.c.accent), { paddingHorizontal: t.space[4], fontFamily: t.hand }]}>{y}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.space[2], paddingHorizontal: t.space[4], paddingVertical: t.space[2] }}>
          <Chip label="Tümü" on={!cat} onPress={() => setCat(null)} />
          {store.categories.map((c) => <Chip key={c.id} label={c.name} color={c.color} on={cat === c.id} onPress={() => setCat(c.id)} />)}
        </ScrollView>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: t.space[2] }}>
          {MONTHS.map((name, i) => {
            const grid = monthGrid(y, i + 1, first);
            return (
              <Pressable key={name} accessibilityRole="button" accessibilityLabel={`${name} ${y}`}
                onPress={() => { nav.setAnchor(toISO(y, i + 1, 1)); nav.pop(); nav.setTab('month'); }}
                style={{ width: '33.33%', padding: t.space[2] }}>
                <Text style={[tx(t, 'sm', t.c.text), { fontWeight: '700', marginBottom: 4 }]}>{name}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {grid.map((d, k) => {
                    const inM = parts(d).m === i + 1;
                    const imp = inM && data.imp.has(d);
                    const fill = inM && data.filled.has(d);
                    return (
                      <View key={k} style={{ width: '14.28%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' }}>
                        {inM ? (
                          <View style={{ width: '78%', height: '78%', borderRadius: 99,
                            backgroundColor: imp ? t.c.terra : fill ? t.c.accent : 'transparent',
                            borderWidth: d === today ? 1.5 : 0, borderColor: t.c.terra }}>
                            {!fill && !imp ? <View style={{ flex: 1, margin: '35%', borderRadius: 99, backgroundColor: t.c.border }} /> : null}
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: t.space[2] }}>
          <SectionTitle>Önemli günler</SectionTitle>
          <IconButton name="add" label="Önemli gün ekle" onPress={() => nav.push({ name: 'important' })} />
        </View>
        {up.length === 0 ? <Text style={[tx(t, 'sm', t.c.muted), { paddingHorizontal: t.space[4] }]}>Doğum günü, sınav, teslim… eklemek için +'ya dokun.</Text> : null}
        {up.map(({ x, date, days }) => (
          <Pressable key={x.id} onPress={() => nav.push({ name: 'important' })} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: t.space[4], paddingVertical: t.space[2], gap: t.space[3] }}>
            <Text style={{ fontSize: 24 }}>{x.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[tx(t, 'base'), { fontFamily: t.hand }]}>{x.title}</Text>
              <Text style={tx(t, 'sm', t.c.muted)}>{formatShort(date)}{x.yearly ? ' · her yıl' : ''}{x.note ? ' · ' + x.note : ''}</Text>
            </View>
            <Text style={tx(t, 'lg', days <= 7 ? t.c.terra : t.c.accent)}>{days === 0 ? 'Bugün' : `${days} gün`}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}

function Chip({ label, on, onPress, color }: { label: string; on: boolean; onPress: () => void; color?: string }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: t.space[3], height: 34, borderRadius: t.radius.pill,
        backgroundColor: on ? t.c.accent : t.c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: t.c.border }}>
      {color ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} /> : null}
      <Text style={tx(t, 'sm', on ? t.c.onAccent : t.c.text)}>{label}</Text>
    </Pressable>
  );
}
export { Chip };

// ---------------- Önemli günler ----------------

const EMOJIS = ['🎂', '🎓', '📝', '🎉', '🌱', '✈️', '❤️', '🏆', '📌', '🩺'];

export function ImportantScreen() {
  const t = useTheme();
  const nav = useNav();
  const { store, update } = useStore();
  const today = todayISO();
  const [form, setForm] = useState<null | { id: string; title: string; date: ISODate; yearly: boolean; emoji: string; note: string }>(null);
  const [pickDate, setPickDate] = useState(false);
  const [ym, setYm] = useState({ y: parts(today).y, m: parts(today).m });
  const list = useMemo(() => upcomingImportant(store, today), [store, today]);
  const past = store.important.filter((x) => !list.some((l) => l.x.id === x.id));
  const blank = () => setForm({ id: newId(), title: '', date: today, yearly: false, emoji: '🎓', note: '' });
  return (
    <Screen>
      <TopBar title="Önemli günler" onBack={nav.pop} right={<IconButton name="add" label="Ekle" onPress={blank} />} />
      <ScrollView contentContainerStyle={{ paddingBottom: t.space[7] }}>
        {list.length === 0 && past.length === 0 ? <EmptyState icon="star-outline" text="Sınav, doğum günü, teslim tarihi… Geri sayımla takip etmek için ekle." action={<Button label="Önemli gün ekle" icon="add" onPress={blank} />} /> : null}
        {list.map(({ x, date, days }) => (
          <Pressable key={x.id} onPress={() => setForm({ ...x })} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: t.space[4], paddingVertical: t.space[3], gap: t.space[3], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.c.border }}>
            <Text style={{ fontSize: 26 }}>{x.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[tx(t, 'base'), { fontFamily: t.hand }]}>{x.title}</Text>
              <Text style={tx(t, 'sm', t.c.muted)}>{formatLong(date)}{x.yearly ? ' · her yıl' : ''}{x.note ? ' · ' + x.note : ''}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={tx(t, 'xl', days <= 7 ? t.c.terra : t.c.accent)}>{days}</Text>
              <Text style={tx(t, 'xs', t.c.muted)}>{days === 0 ? 'bugün' : 'gün kaldı'}</Text>
            </View>
          </Pressable>
        ))}
        {past.length ? <SectionTitle>Geçmiş</SectionTitle> : null}
        {past.map((x) => <SettingRow key={x.id} label={`${x.emoji} ${x.title}`} value={formatShort(x.date)} onPress={() => setForm({ ...x })} />)}
      </ScrollView>
      <Sheet visible={!!form} onClose={() => setForm(null)} title="Önemli gün">
        {form ? (
          <View style={{ paddingHorizontal: t.space[4], gap: t.space[2], paddingBottom: t.space[3] }}>
            <TextInput value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} placeholder="Ad (ör. Fizik finali)" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t)]} maxLength={80} />
            <TextInput value={form.note} onChangeText={(v) => setForm({ ...form, note: v })} placeholder="Not (ör. okul, A-204)" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t)]} maxLength={80} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
              {EMOJIS.map((e) => (
                <Pressable key={e} onPress={() => setForm({ ...form, emoji: e })} style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: form.emoji === e ? t.c.accent + '30' : 'transparent' }}>
                  <Text style={{ fontSize: 24 }}>{e}</Text>
                </Pressable>
              ))}
            </View>
            <SettingRow icon="calendar-outline" label="Tarih" value={formatShort(form.date) + ' ' + parts(form.date).y} onPress={() => { setYm({ y: parts(form.date).y, m: parts(form.date).m }); setPickDate(true); }} />
            {pickDate ? <MonthGrid year={ym.y} month={ym.m} onChangeMonth={(y, m) => setYm({ y, m })} selected={form.date} onPick={(d) => { setForm({ ...form, date: d }); setPickDate(false); }} /> : null}
            <SettingRow icon="repeat" label="Her yıl tekrarla" toggle={form.yearly} onToggle={(v) => setForm({ ...form, yearly: v })} />
            <Button label="Kaydet" disabled={!form.title.trim()} onPress={() => { update((s) => saveImportant(s, { ...form, title: form.title.trim() })); setForm(null); }} />
            {store.important.some((x) => x.id === form.id) ? (
              <Button label="Sil" variant="danger" onPress={() => { update((s) => deleteImportant(s, form.id)); setForm(null); }} />
            ) : null}
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

// ---------------- Haftalık değerlendirme ----------------

export function ReviewScreen({ date }: { date: ISODate }) {
  const t = useTheme();
  const nav = useNav();
  const { store, update } = useStore();
  const first = store.settings.firstDayOfWeek;
  const sum = useMemo(() => weekSummary(store, date, first), [store, date, first]);
  const wk = weekKey(sum.dates[0]);
  const saved = store.reviews[wk] ?? { good: '', change: '' };
  const [good, setGood] = useState(saved.good);
  const [change, setChange] = useState(saved.change);
  const [habit, setHabit] = useState('');
  useEffect(() => {
    const id = setTimeout(() => update((s) => setReview(s, wk, { good, change })), 400);
    return () => clearTimeout(id);
  }, [good, change]);
  const last = sum.dates[sum.dates.length - 1];
  return (
    <Screen>
      <TopBar title="Haftalık değerlendirme" onBack={nav.pop} />
      <ScrollView contentContainerStyle={{ paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
        <Text style={[tx(t, 'xs', t.c.terra), { paddingHorizontal: t.space[4], letterSpacing: 0.8 }]}>
          {DAYS[dayOfWeek(last)].toLocaleUpperCase('tr')} · {formatShort(last).toLocaleUpperCase('tr')}
        </Text>
        <View style={{ flexDirection: 'row', gap: t.space[3], padding: t.space[4] }}>
          <Stat big={`${sum.done}/${sum.tasks}`} label="Tamamlanan" />
          <Stat big={`${sum.prDone}/${sum.priorities.length || 3}`} label="Öncelikler" sub={sum.priorities.filter((p) => !p.done).map((p) => p.text).slice(0, 1).map((x) => x + ' kaldı')[0]} />
        </View>
        <SectionTitle>Bu hafta ne iyi gitti?</SectionTitle>
        <TextInput multiline value={good} onChangeText={setGood} placeholder="İki vizeyi de sakin geçtim…" placeholderTextColor={t.c.muted}
          style={[tx(t, 'base'), inputStyle(t), { marginHorizontal: t.space[4], minHeight: 90, textAlignVertical: 'top', fontFamily: t.hand }]} />
        <SectionTitle>Neyi değiştiririm?</SectionTitle>
        <TextInput multiline value={change} onChangeText={setChange} placeholder="Geceleri telefonu erken bırak…" placeholderTextColor={t.c.muted}
          style={[tx(t, 'base'), inputStyle(t), { marginHorizontal: t.space[4], minHeight: 90, textAlignVertical: 'top', fontFamily: t.hand }]} />

        <SectionTitle>Alışkanlık ızgarası</SectionTitle>
        <View style={{ paddingHorizontal: t.space[4] }}>
          <View style={{ flexDirection: 'row', marginLeft: 96 }}>
            {sum.dates.map((d) => <Text key={d} style={[tx(t, 'xs', t.c.muted), { flex: 1, textAlign: 'center' }]}>{DAYS_SHORT[dayOfWeek(d)].charAt(0)}</Text>)}
          </View>
          {store.habits.map((h) => (
            <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', height: 40 }}>
              <Pressable onLongPress={() => Alert.alert('Alışkanlık silinsin mi?', h.name, [{ text: 'Vazgeç', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress: () => update((s) => removeHabit(s, h.id)) }])}
                style={{ width: 96 }}>
                <Text numberOfLines={1} style={[tx(t, 'sm'), { fontFamily: t.hand }]}>{h.name}</Text>
              </Pressable>
              {sum.dates.map((d) => {
                const on = (store.habitLog[h.id] ?? []).includes(d);
                return (
                  <Pressable key={d} onPress={() => update((s) => toggleHabit(s, h.id, d))} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                    accessibilityLabel={`${h.name}, ${formatShort(d)}`} style={{ flex: 1, alignItems: 'center' }}>
                    <View style={{ width: 24, height: 24, borderRadius: 4, borderWidth: 1.5, borderColor: on ? t.c.accent : t.c.borderInput, backgroundColor: on ? t.c.accent : 'transparent' }} />
                  </Pressable>
                );
              })}
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[2] }}>
            <TextInput value={habit} onChangeText={setHabit} placeholder="Yeni alışkanlık (ör. Su 2L)" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t), { flex: 1 }]} maxLength={40}
              onSubmitEditing={() => { update((s) => addHabit(s, habit)); setHabit(''); }} />
            <Button label="Ekle" disabled={!habit.trim()} onPress={() => { update((s) => addHabit(s, habit)); setHabit(''); }} />
          </View>
        </View>

        <SectionTitle>{`Taşınacaklar · ${sum.open.length}`}</SectionTitle>
        {sum.open.map((e) => <Text key={e.id} style={[tx(t, 'base'), { paddingHorizontal: t.space[4], fontFamily: t.hand }]}>☐ {e.text} <Text style={tx(t, 'xs', t.c.muted)}>{formatShort(e.date)}</Text></Text>)}
        <View style={{ padding: t.space[4] }}>
          <Button label="Gelecek haftaya taşı" icon="arrow-forward" disabled={sum.open.length === 0}
            onPress={() => {
              let n = 0;
              update((s) => { const r = carryOver(s, date, first); n = r.moved; return r.store; });
              setTimeout(() => Alert.alert('Taşındı', `${n} görev gelecek haftaya aktarıldı.`), 50);
            }} />
        </View>
      </ScrollView>
    </Screen>
  );
}

function Stat({ big, label, sub }: { big: string; label: string; sub?: string }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.c.surface }}>
      <Text style={tx(t, 'xs', t.c.muted)}>{label}</Text>
      <Text style={[tx(t, 'display', t.c.accent), { fontFamily: t.hand }]}>{big}</Text>
      {sub ? <Text numberOfLines={1} style={tx(t, 'xs', t.c.muted)}>{sub}</Text> : null}
    </View>
  );
}

// ---------------- Kategoriler ----------------

export function CategoriesScreen() {
  const t = useTheme();
  const nav = useNav();
  const { store, update } = useStore();
  const [form, setForm] = useState<null | { id: string; name: string; color: string }>(null);
  return (
    <Screen>
      <TopBar title="Kategoriler" onBack={nav.pop} right={<IconButton name="add" label="Kategori ekle" onPress={() => setForm({ id: newId(), name: '', color: CAT_COLORS[store.categories.length % CAT_COLORS.length] })} />} />
      <ScrollView>
        <Text style={[tx(t, 'sm', t.c.muted), { padding: t.space[4] }]}>Kayıtlara kategori vermek için kaydın ⋯ menüsünü kullan ya da yazarken #okul gibi etiket ekle. Renk kaydın sol kenarında şerit olur.</Text>
        {store.categories.map((c) => (
          <Pressable key={c.id} onPress={() => setForm({ ...c })} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingHorizontal: t.space[4], minHeight: t.size.bar }}>
            <View style={{ width: 6, height: 30, borderRadius: 3, backgroundColor: c.color }} />
            <Text style={[tx(t, 'base'), { flex: 1 }]}>{c.name}</Text>
            <Text style={tx(t, 'sm', t.c.muted)}>{store.entries.filter((e) => e.categoryId === c.id).length} kayıt</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Sheet visible={!!form} onClose={() => setForm(null)} title="Kategori">
        {form ? (
          <View style={{ paddingHorizontal: t.space[4], gap: t.space[3], paddingBottom: t.space[3] }}>
            <TextInput value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Ad" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t)]} maxLength={24} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
              {CAT_COLORS.map((c) => (
                <Pressable key={c} onPress={() => setForm({ ...form, color: c })} accessibilityLabel="Renk"
                  style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c, borderWidth: form.color === c ? 3 : 0, borderColor: t.c.text }} />
              ))}
            </View>
            <Button label="Kaydet" disabled={!form.name.trim()} onPress={() => { update((s) => saveCategory(s, { ...form, name: form.name.trim() })); setForm(null); }} />
            {store.categories.some((c) => c.id === form.id) ? <Button label="Sil" variant="danger" onPress={() => { update((s) => deleteCategory(s, form.id)); setForm(null); }} /> : null}
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

// ---------------- Şablonlar ----------------

export function TemplatesScreen() {
  const t = useTheme();
  const nav = useNav();
  const { store, update } = useStore();
  const today = todayISO();
  const [tab, setTab] = useState<'ders' | 'sinav' | 'tatil'>('ders');
  const [lessons, setLessons] = useState<Lesson[]>([{ name: '', weekday: 1, time: '09:00', room: '' }]);
  const [weeks, setWeeks] = useState('14');
  const [exams, setExams] = useState<Exam[]>([{ name: '', date: addDays(today, 7), time: '09:00' }]);
  const [study, setStudy] = useState('2');
  const [studyTime, setStudyTime] = useState('19:00');
  const [cat, setCat] = useState<string | undefined>(store.categories.find((c) => c.id === 'okul')?.id);
  const [pickFor, setPickFor] = useState<number | null>(null);
  const [ym, setYm] = useState({ y: parts(today).y, m: parts(today).m });
  const okTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  return (
    <Screen>
      <TopBar title="Şablonlar" onBack={nav.pop} />
      <View style={{ flexDirection: 'row', gap: t.space[2], paddingHorizontal: t.space[4], paddingBottom: t.space[2] }}>
        <Chip label="Ders programı" on={tab === 'ders'} onPress={() => setTab('ders')} />
        <Chip label="Sınav haftası" on={tab === 'sinav'} onPress={() => setTab('sinav')} />
        <Chip label="Tatil haftası" on={tab === 'tatil'} onPress={() => setTab('tatil')} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: t.space[4], gap: t.space[2], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
        <Text style={tx(t, 'xs', t.c.muted)}>KATEGORİ</Text>
        <ScrollView horizontal contentContainerStyle={{ gap: t.space[2] }}>
          <Chip label="Yok" on={!cat} onPress={() => setCat(undefined)} />
          {store.categories.map((c) => <Chip key={c.id} label={c.name} color={c.color} on={cat === c.id} onPress={() => setCat(c.id)} />)}
        </ScrollView>
        {tab === 'ders' ? (
          <>
            <Text style={tx(t, 'sm', t.c.muted)}>Her ders, dönem boyunca her hafta aynı gün ve saatte tekrar eder. Tatil haftalarını "Tatil haftası" sekmesinden atlayabilirsin.</Text>
            {lessons.map((l, i) => (
              <View key={i} style={{ gap: t.space[1], padding: t.space[2], borderRadius: t.radius.md, backgroundColor: t.c.surface }}>
                <TextInput value={l.name} onChangeText={(v) => setLessons(lessons.map((x, j) => (j === i ? { ...x, name: v } : x)))} placeholder="Ders adı (ör. Fizik II)" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t)]} />
                <ScrollView horizontal contentContainerStyle={{ gap: 4 }}>
                  {[1, 2, 3, 4, 5, 6, 0].map((wd) => <Chip key={wd} label={DAYS_SHORT[wd]} on={l.weekday === wd} onPress={() => setLessons(lessons.map((x, j) => (j === i ? { ...x, weekday: wd } : x)))} />)}
                </ScrollView>
                <View style={{ flexDirection: 'row', gap: t.space[2] }}>
                  <TextInput value={l.time} onChangeText={(v) => setLessons(lessons.map((x, j) => (j === i ? { ...x, time: v } : x)))} placeholder="09:00" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t), { width: 90, borderColor: okTime(l.time) ? t.c.borderInput : t.c.danger }]} maxLength={5} />
                  <TextInput value={l.room} onChangeText={(v) => setLessons(lessons.map((x, j) => (j === i ? { ...x, room: v } : x)))} placeholder="Derslik (ör. A-204)" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t), { flex: 1 }]} />
                </View>
              </View>
            ))}
            <Button label="Ders ekle" variant="secondary" icon="add" onPress={() => setLessons([...lessons, { name: '', weekday: 1, time: '09:00', room: '' }])} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
              <Text style={tx(t, 'base')}>Dönem kaç hafta?</Text>
              <TextInput value={weeks} onChangeText={(v) => setWeeks(v.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" style={[tx(t, 'base'), inputStyle(t), { width: 70 }]} />
            </View>
            <Button label="Programı yerleştir" icon="checkmark" disabled={!lessons.some((l) => l.name.trim() && okTime(l.time))}
              onPress={() => {
                const ok = lessons.filter((l) => l.name.trim() && okTime(l.time));
                update((s) => applyTimetable(s, ok, today, Math.max(1, Number(weeks) || 14), cat));
                Alert.alert('Ders programı eklendi', `${ok.length} ders ${Number(weeks) || 14} hafta boyunca tekrar edecek.`);
                nav.pop();
              }} />
          </>
        ) : null}
        {tab === 'sinav' ? (
          <>
            <Text style={tx(t, 'sm', t.c.muted)}>Sınavları ve öncesindeki çalışma bloklarını tek seferde deftere yerleştirir.</Text>
            {exams.map((ex, i) => (
              <View key={i} style={{ gap: t.space[1], padding: t.space[2], borderRadius: t.radius.md, backgroundColor: t.c.surface }}>
                <TextInput value={ex.name} onChangeText={(v) => setExams(exams.map((x, j) => (j === i ? { ...x, name: v } : x)))} placeholder="Ders (ör. Devre)" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t)]} />
                <View style={{ flexDirection: 'row', gap: t.space[2], alignItems: 'center' }}>
                  <Button label={formatShort(ex.date)} variant="secondary" icon="calendar-outline" onPress={() => { setYm({ y: parts(ex.date).y, m: parts(ex.date).m }); setPickFor(pickFor === i ? null : i); }} style={{ flex: 1 }} />
                  <TextInput value={ex.time} onChangeText={(v) => setExams(exams.map((x, j) => (j === i ? { ...x, time: v } : x)))} style={[tx(t, 'base'), inputStyle(t), { width: 90, borderColor: okTime(ex.time) ? t.c.borderInput : t.c.danger }]} maxLength={5} />
                </View>
                {pickFor === i ? <MonthGrid year={ym.y} month={ym.m} onChangeMonth={(y, m) => setYm({ y, m })} selected={ex.date} onPick={(d) => { setExams(exams.map((x, j) => (j === i ? { ...x, date: d } : x))); setPickFor(null); }} /> : null}
              </View>
            ))}
            <Button label="Sınav ekle" variant="secondary" icon="add" onPress={() => setExams([...exams, { name: '', date: addDays(exams[exams.length - 1]?.date ?? today, 1), time: '09:00' }])} />
            {nushaReady() ? (
              <Button label="Nüsha'daki sınavları al" variant="secondary" icon="school-outline" onPress={async () => {
                const r = await nushaExams();
                if (r.error) { Alert.alert('Alınamadı', r.error.includes('Ekosistem') ? 'Nüsha\'yı güncelle (2.1.1 ve sonrası Açık Defter\'e izin verir).' : r.error); return; }
                if (!r.exams.length) { Alert.alert('Sınav yok', 'Nüsha\'da yaklaşan sınav tanımlı değil.'); return; }
                setExams([...exams.filter((e) => e.name.trim()), ...r.exams]);
              }} />
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
              <Text style={[tx(t, 'base'), { flex: 1 }]}>Her sınavdan önce kaç gün çalışma?</Text>
              <TextInput value={study} onChangeText={(v) => setStudy(v.replace(/\D/g, '').slice(0, 1))} keyboardType="number-pad" style={[tx(t, 'base'), inputStyle(t), { width: 56 }]} />
              <TextInput value={studyTime} onChangeText={setStudyTime} style={[tx(t, 'base'), inputStyle(t), { width: 80, borderColor: okTime(studyTime) ? t.c.borderInput : t.c.danger }]} maxLength={5} />
            </View>
            <Button label="Sınav haftasını yerleştir" icon="checkmark" disabled={!exams.some((e) => e.name.trim()) || !okTime(studyTime) || exams.some((e) => e.name.trim() && !okTime(e.time))}
              onPress={() => {
                let n = 0;
                update((s) => { const r = applyExamWeek(s, exams.filter((e) => e.name.trim()), Number(study) || 0, studyTime, cat); n = r.n; return r.store; });
                setTimeout(() => Alert.alert('Sınav haftası hazır', `${n} kayıt eklendi.`), 50);
                nav.pop();
              }} />
          </>
        ) : null}
        {tab === 'tatil' ? (
          <>
            <Text style={tx(t, 'sm', t.c.muted)}>Seçtiğin haftadaki haftalık tekrarlar (ör. dersler) o hafta için atlanır; sonraki haftalarda devam eder.</Text>
            <MonthGrid year={ym.y} month={ym.m} onChangeMonth={(y, m) => setYm({ y, m })} selected={null}
              onPick={(d) => {
                Alert.alert('Tatil haftası', `${formatShort(weekDates(d, store.settings.firstDayOfWeek)[0])} haftasındaki ${cat ? 'bu kategorideki ' : ''}haftalık tekrarlar atlansın mı?`, [
                  { text: 'Vazgeç', style: 'cancel' },
                  { text: 'Atla', onPress: () => {
                    let n = 0;
                    update((s) => { const r = skipWeek(s, d, s.settings.firstDayOfWeek, cat); n = r.n; return r.store; });
                    setTimeout(() => Alert.alert('Tamam', `${n} tekrar o hafta için atlandı.`), 50);
                  } },
                ]);
              }} />
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

// ---------------- Ay kapağı ----------------

export function MonthCover({ y, m }: { y: number; m: number }) {
  const t = useTheme();
  const { store, update } = useStore();
  const key = monthKey(y, m);
  const cover = store.covers[key];
  const quote = cover?.quote || QUOTES[(m - 1) % QUOTES.length];
  const [edit, setEdit] = useState(false);
  const [q, setQ] = useState(quote);
  const pickPhoto = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
      if (r.canceled) return;
      const dir = new Directory(Paths.document, 'kapaklar');
      if (!dir.exists) dir.create();
      const dst = new File(dir, `${key}-${Date.now()}.jpg`);
      new File(r.assets[0].uri).copy(dst);
      if (cover?.uri) { try { new File(cover.uri).delete(); } catch { /* yok */ } }
      update((s) => ({ ...s, covers: { ...s.covers, [key]: { uri: dst.uri, quote: s.covers[key]?.quote ?? '' } } }));
    } catch {
      Alert.alert('Fotoğraf eklenemedi', 'Dosya okunamadı.');
    }
  };
  return (
    <>
      <Pressable onPress={() => { setQ(quote); setEdit(true); }} accessibilityRole="button" accessibilityLabel={`${MONTHS[m - 1]} kapağı: ${quote}`}
        style={{ marginHorizontal: t.space[3], marginBottom: t.space[2], height: 120, borderRadius: t.radius.lg, overflow: 'hidden', backgroundColor: t.c.surface, justifyContent: 'flex-end' }}>
        {cover?.uri ? <Image source={{ uri: cover.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: t.c.accent + '18' }]}>
            <Text style={{ position: 'absolute', right: 16, top: 8, fontSize: 56, opacity: 0.35 }}>{['❄️', '💗', '🌱', '🌷', '🌼', '☀️', '🏖️', '🍉', '🍂', '🎃', '🍁', '🎄'][m - 1]}</Text>
          </View>
        )}
        <View style={{ padding: t.space[3], backgroundColor: cover?.uri ? '#00000055' : 'transparent' }}>
          <Text style={[tx(t, 'xl', cover?.uri ? '#ffffff' : t.c.accent), { fontFamily: t.hand }]}>{MONTHS[m - 1]} {y}</Text>
          <Text style={[tx(t, 'sm', cover?.uri ? '#ffffffdd' : t.c.muted), { fontFamily: t.hand, fontStyle: 'italic' }]}>“{quote}”</Text>
        </View>
      </Pressable>
      <Sheet visible={edit} onClose={() => setEdit(false)} title={`${MONTHS[m - 1]} kapağı`}>
        <View style={{ paddingHorizontal: t.space[4], gap: t.space[2], paddingBottom: t.space[3] }}>
          <TextInput value={q} onChangeText={setQ} placeholder="Ayın sözü" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t), { fontFamily: t.hand }]} maxLength={120} />
          <Button label="Sözü kaydet" onPress={() => { update((s) => ({ ...s, covers: { ...s.covers, [key]: { uri: s.covers[key]?.uri ?? null, quote: q.trim() } } })); setEdit(false); }} />
          <Button label={cover?.uri ? 'Fotoğrafı değiştir' : 'Galeriden fotoğraf seç'} variant="secondary" icon="image-outline" onPress={() => { setEdit(false); void pickPhoto(); }} />
          {cover?.uri ? <Button label="Fotoğrafı kaldır" variant="secondary" onPress={() => { update((s) => ({ ...s, covers: { ...s.covers, [key]: { uri: null, quote: s.covers[key]?.quote ?? '' } } })); setEdit(false); }} /> : null}
        </View>
      </Sheet>
    </>
  );
}

export { OptionRow };
