import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { MonthGrid } from '../components/MonthGrid';
import {
  DAYS, ISODate, addDays, dayOfWeek, formatLong, parts, todayISO, weekDates, weekKey, weekTitle,
} from '../lib/dates';
import { Item, itemsForDate } from '../lib/model';
import { useNav } from '../nav';
import { useStore } from '../store';
import { Theme, tx, useTheme } from '../theme';
import { Icon, IconButton, Screen, Sheet, TopBar } from '../ui';

const SWIPE_MIN = 56;

function rowHeight(t: Theme) {
  return Math.round(t.size.row * t.scale);
}

/** Satır çizgileriyle dolu alan; sığmayanlar "+N daha" olarak gösterilir. */
function RuledRows({ lines, empty }: { lines: React.ReactNode[]; empty?: string }) {
  const t = useTheme();
  const [h, setH] = useState(0);
  const rh = rowHeight(t);
  const rows = Math.max(1, Math.floor(h / rh));
  const overflow = lines.length > rows;
  const shown = overflow ? lines.slice(0, rows - 1) : lines;
  return (
    <View style={{ flex: 1 }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      {h > 0
        ? Array.from({ length: rows }).map((_, i) => (
            <View
              key={i}
              style={{
                height: rh, justifyContent: 'center',
                borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.c.border,
              }}
            >
              {i < shown.length ? (
                shown[i]
              ) : overflow && i === rows - 1 ? (
                <Text style={tx(t, 'sm', t.c.accent)}>+{lines.length - shown.length} daha</Text>
              ) : i === 0 && lines.length === 0 && empty ? (
                <Text style={[tx(t, 'sm', t.c.muted), { opacity: 0.7 }]}>{empty}</Text>
              ) : null}
            </View>
          ))
        : null}
    </View>
  );
}

function ItemLine({ item }: { item: Item }) {
  const t = useTheme();
  const done = item.isTask && item.done;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
      {item.isTask ? (
        <Icon
          name={done ? 'checkmark-circle' : 'ellipse-outline'}
          size={Math.round(14 * t.scale)}
          color={done ? t.c.success : t.c.borderInput}
        />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          tx(t, 'sm', done ? t.c.muted : t.c.text),
          { flex: 1, textDecorationLine: done ? 'line-through' : 'none' },
        ]}
      >
        {item.text}
      </Text>
      {item.rule ? <Icon name="repeat" size={12} /> : null}
      {item.reminderAt ? <Icon name="notifications-outline" size={12} /> : null}
    </View>
  );
}

function DayCell({ date, today }: { date: ISODate; today: ISODate }) {
  const t = useTheme();
  const { store } = useStore();
  const nav = useNav();
  const items = useMemo(() => itemsForDate(store, date), [store, date]);
  const dow = dayOfWeek(date);
  const isToday = date === today;
  const weekend = dow === 0 || dow === 6;
  const summary =
    items.length === 0 ? 'kayıt yok' : `${items.length} kayıt: ${items.map((i) => i.text).join(', ')}`;
  return (
    <Pressable
      onPress={() => nav.push({ name: 'day', date })}
      accessibilityRole="button"
      accessibilityLabel={`${formatLong(date)}${isToday ? ', bugün' : ''}, ${summary}`}
      accessibilityHint="Günü açıp kayıt yazmak için dokunun"
      style={({ pressed }) => ({
        flex: 1, paddingHorizontal: t.space[3], paddingTop: t.space[2],
        backgroundColor: pressed ? t.c.surface : 'transparent',
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginBottom: t.space[1] }}>
        <View
          style={{
            minWidth: Math.round((t.space[6] - t.space[1]) * t.scale),
            height: Math.round((t.space[6] - t.space[1]) * t.scale),
            paddingHorizontal: t.space[1], borderRadius: t.radius.pill,
            alignItems: 'center', justifyContent: 'center',
            backgroundColor: isToday ? t.c.accent : 'transparent',
          }}
        >
          <Text style={[tx(t, 'lg', isToday ? t.c.onAccent : t.c.text), { lineHeight: undefined }]}>
            {parts(date).d}
          </Text>
        </View>
        <Text
          numberOfLines={1}
          style={[
            tx(t, 'xs', isToday || weekend ? t.c.accent : t.c.muted),
            { flex: 1, textTransform: 'uppercase', letterSpacing: 0.6 },
          ]}
        >
          {DAYS[dow]}
        </Text>
      </View>
      <RuledRows lines={items.map((i) => <ItemLine key={i.key} item={i} />)} />
    </Pressable>
  );
}

function WeekNoteCell({ dates }: { dates: ISODate[] }) {
  const t = useTheme();
  const { store } = useStore();
  const nav = useNav();
  const key = weekKey(dates[0]);
  const text = store.weekNotes[key] ?? '';
  const lines = text.split('\n').filter((l) => l.trim() !== '');
  return (
    <Pressable
      onPress={() => nav.push({ name: 'weeknote', key, title: weekTitle(dates) })}
      accessibilityRole="button"
      accessibilityLabel={`Hafta notu${text ? ': ' + text : ', boş'}`}
      style={({ pressed }) => ({
        flex: 1, paddingHorizontal: t.space[3], paddingTop: t.space[2],
        backgroundColor: pressed ? t.c.surface : 'transparent',
      })}
    >
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', gap: t.space[2],
          height: t.space[6] - t.space[1], marginBottom: t.space[1],
        }}
      >
        <Icon name="create-outline" size={18} />
        <Text style={[tx(t, 'xs', t.c.muted), { textTransform: 'uppercase', letterSpacing: 0.6 }]}>
          Hafta notu
        </Text>
      </View>
      <RuledRows
        empty="Bu haftanın notu…"
        lines={lines.map((l, i) => (
          <Text key={i} numberOfLines={1} style={tx(t, 'sm')}>{l}</Text>
        ))}
      />
    </Pressable>
  );
}

export function WeekScreen() {
  const t = useTheme();
  const nav = useNav();
  const { store } = useStore();
  const { width } = useWindowDimensions();
  const first = store.settings.firstDayOfWeek;
  const twoDay = store.settings.weekLayout === 'twoDay';
  const dates = useMemo(
    () => (twoDay ? [nav.anchor, addDays(nav.anchor, 1)] : weekDates(nav.anchor, first)),
    [nav.anchor, first, twoDay],
  );
  const step = twoDay ? 2 : 7;
  const [today, setToday] = useState(todayISO());
  const [picker, setPicker] = useState(false);
  const [pickerMonth, setPickerMonth] = useState(() => {
    const p = parts(nav.anchor);
    return { y: p.y, m: p.m };
  });

  // Gece yarısı geçince "bugün" vurgusu güncellensin.
  useEffect(() => {
    const id = setInterval(() => setToday(todayISO()), 60000);
    return () => clearInterval(id);
  }, []);

  const x = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);
  const live = useRef({ anchor: nav.anchor, width, setAnchor: nav.setAnchor, dur: t.motion.base, step });
  live.current = { anchor: nav.anchor, width, setAnchor: nav.setAnchor, dur: t.motion.base, step };

  const turn = useRef((dir: 1 | -1) => {
    if (busy.current) return;
    busy.current = true;
    const { width: w, dur } = live.current;
    Animated.timing(x, { toValue: -dir * w, duration: dur, useNativeDriver: true }).start(() => {
      live.current.setAnchor(addDays(live.current.anchor, live.current.step * dir));
      x.setValue(dir * w);
      Animated.timing(x, { toValue: 0, duration: dur, useNativeDriver: true }).start(() => {
        busy.current = false;
      });
    });
  }).current;

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) =>
        !busy.current && Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderMove: (_e, g) => {
        if (!busy.current) x.setValue(g.dx);
      },
      onPanResponderRelease: (_e, g) => {
        if (g.dx <= -SWIPE_MIN) turn(1);
        else if (g.dx >= SWIPE_MIN) turn(-1);
        else Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
      },
    }),
  ).current;

  const openPicker = () => {
    const p = parts(nav.anchor);
    setPickerMonth({ y: p.y, m: p.m });
    setPicker(true);
  };

  const onThisWeek = dates.includes(today);
  const leftCol = dates.slice(0, 4);
  const rightCol = dates.slice(4);
  const divider = { backgroundColor: t.c.border };

  return (
    <Screen bottomInset={false}>
      <TopBar
        left={
          <>
            <IconButton name="settings-outline" label="Ayarlar" onPress={() => nav.push({ name: 'settings' })} />
            <Pressable
              onPress={openPicker}
              accessibilityRole="button"
              accessibilityLabel={`${weekTitle(dates)}, tarihe gitmek için dokunun`}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', gap: t.space[1],
                minHeight: t.size.touch, paddingHorizontal: t.space[2], opacity: pressed ? 0.6 : 1,
              })}
            >
              <Text style={tx(t, 'lg')}>{weekTitle(dates)}</Text>
              <Icon name="chevron-down" size={16} />
            </Pressable>
          </>
        }
        right={
          <>
            <IconButton name="search" label="Ara" onPress={() => nav.push({ name: 'search' })} />
            <IconButton
              name={onThisWeek ? 'home' : 'home-outline'}
              label={twoDay ? 'Bugüne dön' : 'Bu haftaya dön'}
              color={onThisWeek ? t.c.accent : t.c.muted}
              onPress={() => nav.setAnchor(today)}
            />
          </>
        }
      />
      <View style={{ flex: 1, overflow: 'hidden' }} {...pan.panHandlers}>
        <Animated.View
          style={{
            flex: 1, flexDirection: 'row', transform: [{ translateX: x }],
            borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.c.border,
          }}
        >
          {twoDay ? (
            <View style={{ flex: 1 }}>
              {dates.map((d, i) => (
                <React.Fragment key={d}>
                  {i > 0 ? <View style={[{ height: StyleSheet.hairlineWidth }, divider]} /> : null}
                  <DayCell date={d} today={today} />
                </React.Fragment>
              ))}
            </View>
          ) : (
          <>
          <View style={{ flex: 1 }}>
            {leftCol.map((d, i) => (
              <React.Fragment key={d}>
                {i > 0 ? <View style={[{ height: StyleSheet.hairlineWidth }, divider]} /> : null}
                <DayCell date={d} today={today} />
              </React.Fragment>
            ))}
          </View>
          <View style={[{ width: StyleSheet.hairlineWidth }, divider]} />
          <View style={{ flex: 1 }}>
            {rightCol.map((d) => (
              <React.Fragment key={d}>
                <DayCell date={d} today={today} />
                <View style={[{ height: StyleSheet.hairlineWidth }, divider]} />
              </React.Fragment>
            ))}
            <WeekNoteCell dates={dates} />
          </View>
          </>
          )}
        </Animated.View>
      </View>
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.c.border,
        }}
      >
        <IconButton name="chevron-back" label={twoDay ? 'Önceki iki gün' : 'Önceki hafta'} onPress={() => turn(-1)} />
        <Text style={tx(t, 'xs', t.c.muted)}>
          {parts(dates[0]).d} – {parts(dates[dates.length - 1]).d} · sayfayı çevirmek için kaydırın
        </Text>
        <IconButton name="chevron-forward" label={twoDay ? 'Sonraki iki gün' : 'Sonraki hafta'} onPress={() => turn(1)} />
      </View>

      <Sheet visible={picker} onClose={() => setPicker(false)} title="Tarihe git">
        <MonthGrid
          year={pickerMonth.y}
          month={pickerMonth.m}
          onChangeMonth={(y, m) => setPickerMonth({ y, m })}
          selected={null}
          onPick={(d) => {
            nav.setAnchor(d);
            setPicker(false);
          }}
        />
        <View style={{ height: t.space[3] }} />
      </Sheet>
    </Screen>
  );
}
