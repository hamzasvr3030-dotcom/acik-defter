import * as Clipboard from 'expo-clipboard';
import React, { useMemo, useRef, useState } from 'react';
import {
  Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { ISODate, addDays, formatLong, formatShort, todayISO } from '../lib/dates';
import {
  Item, RULE_LABEL, Rule, addEntry, deleteEntry, deleteRecurrence, itemsForDate,
  makeRecurring, moveEntry, newId, skipOccurrence, toggleDone, toggleTask, updateEntry,
  updateRecurrence,
} from '../lib/model';
import { cancelReminder, ensureReady, scheduleReminder } from '../notify';
import { MonthGrid } from '../components/MonthGrid';
import { addRecurrence, catColor, categoryByName, setItemCategory } from '../lib/defter';
import { minusMinutes, parseNL } from '../lib/nl';
import { parts as dparts } from '../lib/dates';
import { timeOf as itemTime } from '../lib/model';
import { DayGrid, ParsedPreview } from './Defter2';
import { EcoCard } from './Eco3';
import { useStore } from '../store';
import { tx, useTheme } from '../theme';
import {
  Button, Checkbox, Divider, EmptyState, Icon, IconButton, Screen, SettingRow, Sheet, TopBar,
} from '../ui';

type SheetMode = 'actions' | 'repeat' | 'time' | 'cat' | 'move';
type Sort = 'order' | 'open' | 'az';

const SORT_LABEL: Record<Sort, string> = {
  order: 'Varsayılan sıra',
  open: 'Yapılacaklar önce',
  az: 'A’dan Z’ye',
};

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
const two = (n: number) => (n < 10 ? '0' + n : '' + n);

export function DayView({
  date, onBack, title, showSort,
}: { date: ISODate; onBack?: () => void; title?: string; showSort?: boolean }) {
  const t = useTheme();
  const { store, update } = useStore();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [text, setTextState] = useState('');
  // Aynı anda gelen iki dokunuş aynı metni iki kez eklemesin diye güncel metin ref'te tutulur.
  const textRef = useRef('');
  const setText = (v: string) => {
    textRef.current = v;
    setTextState(v);
  };
  const [editing, setEditing] = useState<Item | null>(null);
  const [active, setActive] = useState<Item | null>(null);
  const [mode, setMode] = useState<SheetMode>('actions');
  const [sort, setSort] = useState<Sort>('order');
  const [hour, setHour] = useState(9);
  const [ym, setYm] = useState(() => ({ y: dparts(date).y, m: dparts(date).m }));
  const parsed = useMemo(() => (editing || !text.trim() ? null : parseNL(text, date, todayISO())), [text, editing, date]);
  const smart = parsed && parsed.understood ? parsed : null;
  const grid = store.settings.dayGrid;
  const [minute, setMinute] = useState(0);

  const raw = useMemo(() => itemsForDate(store, date), [store, date]);
  const items = useMemo(() => {
    if (sort === 'order') return raw;
    const copy = [...raw];
    if (sort === 'az') copy.sort((a, b) => a.text.localeCompare(b.text, 'tr'));
    else copy.sort((a, b) => Number(a.isTask && a.done) - Number(b.isTask && b.done));
    return copy;
  }, [raw, sort]);

  const tasks = raw.filter((i) => i.isTask);
  const doneCount = tasks.filter((i) => i.done).length;

  const entryOf = (id: string) => store.entries.find((e) => e.id === id);

  /** Hatırlatıcısı olan kaydın metni veya günü değişince bildirimi yeniden kurar. */
  const resyncReminder = async (id: string, newDate: ISODate, newText: string) => {
    const e = entryOf(id);
    if (!e || !e.reminderAt) return;
    await cancelReminder(e.notificationId);
    const res = await scheduleReminder(newDate, e.reminderAt, newText);
    if (res.ok) {
      update((s) => updateEntry(s, id, { notificationId: res.id }, Date.now()));
    } else {
      update((s) => updateEntry(s, id, { reminderAt: null, notificationId: null }, Date.now()));
      if (res.reason !== 'past') {
        Alert.alert('Hatırlatıcı kaldırıldı', 'Bildirim yeniden kurulamadı.');
      }
    }
  };

  const submit = () => {
    const clean = textRef.current.trim();
    if (editing) {
      if (!clean) {
        cancelEdit();
        return;
      }
      if (editing.kind === 'entry') {
        update((s) => updateEntry(s, editing.id, { text: clean }, Date.now()));
        void resyncReminder(editing.id, editing.date, clean);
      } else {
        update((s) => updateRecurrence(s, editing.id, { text: clean }));
      }
      setEditing(null);
      setText('');
      return;
    }
    if (!clean) return;
    const p = parseNL(clean, date, todayISO());
    if (!p.understood) {
      update((s) => addEntry(s, date, clean, Date.now()));
      setText('');
      return;
    }
    const body = (p.time ? p.time + ' ' : '') + p.title;
    const remindAt = p.time && p.remind !== null ? minusMinutes(p.time, p.remind) : null;
    let entryId: string | null = null;
    update((s0) => {
      let s = s0;
      let catId: string | undefined;
      if (p.category) { const r = categoryByName(s, p.category); s = r.store; catId = r.id; }
      if (p.rule) return addRecurrence(s, body, p.rule, p.date, { categoryId: catId, reminderAt: remindAt });
      const id = newId();
      entryId = id;
      s = addEntry(s, p.date, body, Date.now(), id);
      return catId ? updateEntry(s, id, { categoryId: catId }, Date.now()) : s;
    });
    setText('');
    if (remindAt && !p.rule) {
      const id = entryId;
      void scheduleReminder(p.date, remindAt, body).then((res) => {
        if (res.ok && id) update((s) => updateEntry(s, id, { reminderAt: remindAt, notificationId: res.id }, Date.now()));
      });
    } else if (remindAt && p.rule) void ensureReady();
    if (p.date !== date && !p.rule) Alert.alert('Eklendi', `“${p.title}” ${formatLong(p.date)} gününe yazıldı.`);
  };

  const startEdit = (item: Item) => {
    setEditing(item);
    setText(item.text);
    setActive(null);
    setTimeout(() => input.current?.focus(), 50);
  };

  const cancelEdit = () => {
    setEditing(null);
    setText('');
  };

  const openActions = (item: Item) => {
    setMode('actions');
    setActive(item);
  };

  const close = () => setActive(null);

  const remove = (item: Item) => {
    close();
    if (editing?.key === item.key) cancelEdit();
    if (item.kind === 'entry') {
      void cancelReminder(entryOf(item.id)?.notificationId ?? null);
      update((s) => deleteEntry(s, item.id));
    } else {
      update((s) => skipOccurrence(s, item.id, item.date));
    }
  };

  const removeSeries = (item: Item) => {
    close();
    Alert.alert('Tekrar silinsin mi?', `“${item.text}” tüm günlerden kaldırılacak.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil', style: 'destructive',
        onPress: () => update((s) => deleteRecurrence(s, item.id)),
      },
    ]);
  };

  const repeat = (item: Item, rule: Rule) => {
    close();
    // Tek seferlik bildirim iptal edilir; saat tekrara taşınır ve her tekrar için yeniden kurulur.
    const e = entryOf(item.id);
    if (e?.notificationId) void cancelReminder(e.notificationId);
    update((s) => makeRecurring(s, item.id, rule));
  };

  const move = (item: Item, to: ISODate) => {
    close();
    update((s) => moveEntry(s, item.id, to, Date.now()));
    void resyncReminder(item.id, to, item.text);
  };

  const copy = async (item: Item, cut: boolean) => {
    close();
    await Clipboard.setStringAsync(item.text);
    if (cut) remove(item);
  };

  const paste = async () => {
    const clip = (await Clipboard.getStringAsync()).trim();
    if (!clip) {
      Alert.alert('Pano boş', 'Yapıştırılacak bir metin yok.');
      return;
    }
    const lines = clip.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 50);
    update((s) => lines.reduce((acc, l, i) => addEntry(acc, date, l, Date.now() + i), s));
  };

  const openTime = (item: Item) => {
    if (item.reminderAt) {
      const [h, m] = item.reminderAt.split(':').map(Number);
      setHour(h);
      setMinute(m - (m % 5));
    } else {
      const now = new Date();
      setHour(date === todayISO() ? Math.min(23, now.getHours() + 1) : 9);
      setMinute(0);
    }
    setMode('time');
  };

  const saveReminder = async (item: Item) => {
    const time = `${two(hour)}:${two(minute)}`;
    close();
    if (item.kind === 'rec') {
      // Tekrarın tüm günlerine uygulanır; planlamayı App içindeki eşitleme yapar.
      const ok = await ensureReady().catch(() => false);
      if (!ok) {
        Alert.alert(
          'Hatırlatıcı kurulamadı',
          'Bildirim izni kapalı. Telefonun ayarlarından bu uygulamanın bildirimlerine izin verin.',
        );
        return;
      }
      update((s) => updateRecurrence(s, item.id, { reminderAt: time }));
      return;
    }
    await cancelReminder(entryOf(item.id)?.notificationId ?? null);
    const res = await scheduleReminder(item.date, time, item.text);
    if (res.ok) {
      update((s) => updateEntry(s, item.id, { reminderAt: time, notificationId: res.id }, Date.now()));
      return;
    }
    update((s) => updateEntry(s, item.id, { reminderAt: null, notificationId: null }, Date.now()));
    Alert.alert(
      'Hatırlatıcı kurulamadı',
      res.reason === 'past'
        ? 'Seçtiğiniz saat geçmişte kaldı. Daha ileri bir saat seçin.'
        : res.reason === 'denied'
          ? 'Bildirim izni kapalı. Telefonun ayarlarından bu uygulamanın bildirimlerine izin verin.'
          : 'Bildirim kurulurken bir sorun oluştu. Tekrar deneyin.',
    );
  };

  const clearReminder = (item: Item) => {
    close();
    if (item.kind === 'rec') {
      update((s) => updateRecurrence(s, item.id, { reminderAt: null }));
      return;
    }
    void cancelReminder(entryOf(item.id)?.notificationId ?? null);
    update((s) => updateEntry(s, item.id, { reminderAt: null, notificationId: null }, Date.now()));
  };

  const cycleSort = () => setSort(sort === 'order' ? 'open' : sort === 'open' ? 'az' : 'order');

  return (
    <Screen bottomInset={!!onBack}>
      <TopBar
        title={title ?? formatLong(date)}
        onBack={onBack}
        right={<>
          <IconButton name={grid ? 'list-outline' : 'time-outline'} label={grid ? 'Liste görünümü' : 'Saat ızgarası'} color={grid ? t.c.accent : t.c.muted}
            onPress={() => update((s) => ({ ...s, settings: { ...s.settings, dayGrid: !s.settings.dayGrid } }))} />
          <IconButton name="clipboard-outline" label="Panodan yapıştır" onPress={paste} />
        </>}
      />
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', gap: t.space[2],
          paddingHorizontal: t.space[3], paddingBottom: t.space[2],
        }}
      >
        <TextInput
          ref={input}
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          submitBehavior="submit"
          returnKeyType="done"
          autoFocus={!!onBack}
          placeholder={editing ? 'Kaydı düzenleyin' : 'ör. yarın 15:00 dişçi #okul'}
          placeholderTextColor={t.c.muted}
          accessibilityLabel={editing ? 'Kaydı düzenle' : 'Yeni kayıt'}
          maxLength={500}
          style={[
            tx(t, 'base'),
            {
              flex: 1, minHeight: t.size.touch, paddingHorizontal: t.space[3],
              paddingVertical: t.space[2], borderRadius: t.radius.md, borderWidth: 1,
              borderColor: editing ? t.c.accent : t.c.borderInput, backgroundColor: t.c.raised,
            },
          ]}
        />
        {editing ? (
          <IconButton name="close" label="Düzenlemeyi bırak" onPress={cancelEdit} />
        ) : null}
        <Button
          label={editing ? 'Kaydet' : 'Ekle'}
          onPress={submit}
          disabled={!text.trim()}
        />
      </View>

      {smart ? <ParsedPreview p={smart} catName={smart.category} /> : null}
      {showSort && !smart ? <EcoCard date={date} /> : null}
      {showSort || tasks.length > 0 ? (
        <View
          style={{
            flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            paddingHorizontal: t.space[4], minHeight: t.size.touch,
          }}
        >
          <Text style={tx(t, 'sm', t.c.muted)}>
            {tasks.length > 0 ? `${doneCount} / ${tasks.length} görev tamam` : `${raw.length} kayıt`}
          </Text>
          <Pressable
            onPress={cycleSort}
            accessibilityRole="button"
            accessibilityLabel={`Sıralama: ${SORT_LABEL[sort]}. Değiştirmek için dokunun`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1], minHeight: t.size.touch }}
          >
            <Icon name="swap-vertical" size={16} />
            <Text style={tx(t, 'sm', t.c.muted)}>{SORT_LABEL[sort]}</Text>
          </Pressable>
        </View>
      ) : null}
      <Divider />

      {grid ? <DayGrid date={date} items={raw} onOpen={openActions} timeOf={itemTime} /> : (
      <FlatList
        data={items}
        keyExtractor={(i) => i.key}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: t.space[7] * 4 }}
        ListEmptyComponent={
          <EmptyState icon="calendar-clear-outline" text="Bu gün için kayıt yok. Yukarıya yazıp ekleyin." />
        }
        renderItem={({ item }) => {
          const done = item.isTask && item.done;
          const isEditing = editing?.key === item.key;
          return (
            <View
              style={{
                flexDirection: 'row', alignItems: 'center', paddingLeft: t.space[3],
                minHeight: t.size.bar, gap: t.space[2],
                borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.c.border,
                backgroundColor: isEditing ? t.c.surface : 'transparent',
                borderLeftWidth: 4, borderLeftColor: catColor(store, item.categoryId) ?? 'transparent',
              }}
            >
              {item.isTask ? (
                <Checkbox
                  checked={item.done}
                  label={`${item.text}, ${item.done ? 'tamamlandı' : 'tamamlanmadı'}`}
                  onPress={() => update((s) => toggleDone(s, item, Date.now()))}
                />
              ) : null}
              <Pressable
                onPress={() => startEdit(item)}
                onLongPress={() => openActions(item)}
                accessibilityRole="button"
                accessibilityLabel={item.text}
                accessibilityHint="Düzenlemek için dokunun"
                style={{ flex: 1, paddingVertical: t.space[2] }}
              >
                <Text
                  style={[
                    tx(t, 'base', done ? t.c.muted : t.c.text),
                    { textDecorationLine: done ? 'line-through' : 'none', fontFamily: t.hand },
                  ]}
                >
                  {item.text}
                </Text>
                {item.rule || item.reminderAt ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
                    <Icon name={item.rule ? 'repeat' : 'notifications-outline'} size={13} />
                    <Text style={tx(t, 'sm', t.c.muted)}>
                      {[item.rule ? RULE_LABEL[item.rule] : null, item.reminderAt].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
              <IconButton
                name="ellipsis-horizontal"
                label={`${item.text} için seçenekler`}
                onPress={() => openActions(item)}
              />
            </View>
          );
        }}
      />
      )}

      <Sheet
        visible={!!active}
        onClose={close}
        title={
          mode === 'repeat' ? 'Ne sıklıkla tekrarlansın?'
            : mode === 'time' ? 'Hatırlatma saati' : mode === 'cat' ? 'Kategori' : mode === 'move' ? 'Hangi güne taşınsın?' : active?.text
        }
      >
        {active && mode === 'actions' ? (
          <View>
            <SettingRow icon="pencil-outline" label="Düzenle" onPress={() => startEdit(active)} />
            <SettingRow
              icon={active.isTask ? 'remove-circle-outline' : 'checkmark-circle-outline'}
              label={active.isTask ? 'Görev olmaktan çıkar' : 'Görev yap'}
              hint={active.isTask ? undefined : 'Yanına işaret kutusu ekler'}
              onPress={() => {
                close();
                update((s) => toggleTask(s, active, Date.now()));
              }}
            />
            <SettingRow
              icon="notifications-outline"
              label={active.reminderAt ? 'Hatırlatıcıyı değiştir' : 'Hatırlatıcı kur'}
              hint={active.kind === 'rec' ? 'Tekrarın her gününde' : undefined}
              value={active.reminderAt ?? undefined}
              onPress={() => openTime(active)}
            />
            {active.reminderAt ? (
              <SettingRow
                icon="notifications-off-outline"
                label="Hatırlatıcıyı kaldır"
                onPress={() => clearReminder(active)}
              />
            ) : null}
            <SettingRow icon="pricetag-outline" label="Kategori"
              value={store.categories.find((c) => c.id === active.categoryId)?.name ?? 'Yok'} onPress={() => setMode('cat')} />
            {active.kind === 'entry' ? (
              <>
                <SettingRow icon="repeat" label="Tekrarla" onPress={() => setMode('repeat')} />
                <SettingRow icon="calendar-number-outline" label="Başka güne taşı…" onPress={() => { setYm({ y: dparts(active.date).y, m: dparts(active.date).m }); setMode('move'); }} />
                <SettingRow
                  icon="arrow-forward-outline"
                  label="Ertesi güne taşı"
                  value={formatShort(addDays(active.date, 1))}
                  onPress={() => move(active, addDays(active.date, 1))}
                />
                <SettingRow
                  icon="calendar-outline"
                  label="Gelecek haftaya taşı"
                  value={formatShort(addDays(active.date, 7))}
                  onPress={() => move(active, addDays(active.date, 7))}
                />
              </>
            ) : null}
            <SettingRow icon="copy-outline" label="Kopyala" onPress={() => void copy(active, false)} />
            <SettingRow
              icon="cut-outline"
              label="Kes"
              hint={active.kind === 'rec' ? 'Yalnızca bu günden kaldırır' : undefined}
              onPress={() => void copy(active, true)}
            />
            <SettingRow
              icon="trash-outline"
              label={active.kind === 'rec' ? 'Yalnızca bu günden kaldır' : 'Sil'}
              danger
              onPress={() => remove(active)}
            />
            {active.kind === 'rec' ? (
              <SettingRow
                icon="trash-outline"
                label="Tekrarın tamamını sil"
                danger
                onPress={() => removeSeries(active)}
              />
            ) : null}
          </View>
        ) : null}

        {active && mode === 'cat' ? (
          <View>
            <SettingRow label="Kategori yok" onPress={() => { close(); update((s) => setItemCategory(s, active.kind, active.id, undefined)); }} />
            {store.categories.map((c) => (
              <Pressable key={c.id} onPress={() => { close(); update((s) => setItemCategory(s, active.kind, active.id, c.id)); }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingHorizontal: t.space[4], minHeight: t.size.bar }}>
                <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: c.color }} />
                <Text style={[tx(t, 'base'), { flex: 1 }]}>{c.name}</Text>
                {active.categoryId === c.id ? <Icon name="checkmark" color={t.c.accent} /> : null}
              </Pressable>
            ))}
          </View>
        ) : null}

        {active && mode === 'move' ? (
          <View style={{ paddingBottom: t.space[3] }}>
            <MonthGrid year={ym.y} month={ym.m} onChangeMonth={(y, m) => setYm({ y, m })} selected={active.date} onPick={(d) => move(active, d)} />
          </View>
        ) : null}

        {active && mode === 'repeat' ? (
          <View>
            {(Object.keys(RULE_LABEL) as Rule[]).map((r) => (
              <SettingRow key={r} icon="repeat" label={RULE_LABEL[r]} onPress={() => repeat(active, r)} />
            ))}
          </View>
        ) : null}

        {active && mode === 'time' ? (
          <View style={{ paddingHorizontal: t.space[4], gap: t.space[3], paddingBottom: t.space[3] }}>
            <Text style={[tx(t, 'display', t.c.accent), { textAlign: 'center' }]}>
              {two(hour)}:{two(minute)}
            </Text>
            <Text style={tx(t, 'xs', t.c.muted)}>SAAT</Text>
            <ChipGrid values={HOURS} selected={hour} onPick={setHour} unit="saat" />
            <Text style={tx(t, 'xs', t.c.muted)}>DAKİKA</Text>
            <ChipGrid values={MINUTES} selected={minute} onPick={setMinute} unit="dakika" />
            <Button label="Hatırlatıcıyı kur" icon="notifications" onPress={() => void saveReminder(active)} />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function ChipGrid({
  values, selected, onPick, unit,
}: { values: number[]; selected: number; onPick: (v: number) => void; unit: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[1] }}>
      {values.map((v) => {
        const on = v === selected;
        return (
          <Pressable
            key={v}
            onPress={() => onPick(v)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${v} ${unit}`}
            style={{
              width: '15.5%', height: t.size.touch - t.space[1], borderRadius: t.radius.sm,
              alignItems: 'center', justifyContent: 'center',
              backgroundColor: on ? t.c.accent : t.c.surface,
            }}
          >
            <Text style={[tx(t, 'base', on ? t.c.onAccent : t.c.text), { fontWeight: on ? '700' : '400' }]}>
              {two(v)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
