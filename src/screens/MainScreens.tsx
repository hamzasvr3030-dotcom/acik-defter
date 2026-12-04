// Ay, notlar, not düzenleme, hafta notu, arama ve tekrar listesi ekranları.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { MonthGrid } from '../components/MonthGrid';
import { MonthCover } from './Defter2';
import { ISODate, formatLong, formatShort, parts, todayISO } from '../lib/dates';
import {
  Note, NoteKind, RULE_LABEL, Rule, deleteNote, deleteRecurrence, itemsForDate, newId,
  noteLines, saveNote, search, setWeekNote, updateRecurrence,
} from '../lib/model';
import { useNav } from '../nav';
import { useStore } from '../store';
import { tx, useTheme } from '../theme';
import {
  Button, Divider, EmptyState, Icon, IconButton, OptionRow, Screen, Sheet, TopBar,
} from '../ui';

// ---------- Ay ----------

export function MonthScreen() {
  const t = useTheme();
  const nav = useNav();
  const { store } = useStore();
  const today = todayISO();
  const [ym, setYm] = useState(() => {
    const p = parts(nav.anchor);
    return { y: p.y, m: p.m };
  });
  const [selected, setSelected] = useState<ISODate>(nav.anchor);
  const items = useMemo(() => itemsForDate(store, selected), [store, selected]);

  return (
    <Screen bottomInset={false}>
      <TopBar
        title="Ay"
        right={
          <IconButton
            name="home-outline"
            label="Bugüne dön"
            onPress={() => {
              const p = parts(today);
              setYm({ y: p.y, m: p.m });
              setSelected(today);
            }}
          />
        }
      />
      <ScrollView>
        <MonthCover y={ym.y} m={ym.m} />
        <MonthGrid
          year={ym.y}
          month={ym.m}
          onChangeMonth={(y, m) => setYm({ y, m })}
          selected={selected}
          onPick={setSelected}
          cellHeight={t.size.bar}
        />
        <View style={{ paddingHorizontal: t.space[4], paddingTop: t.space[4], gap: t.space[2] }}>
          <Text accessibilityRole="header" style={tx(t, 'lg')}>{formatLong(selected)}</Text>
          {items.length === 0 ? (
            <Text style={tx(t, 'base', t.c.muted)}>Bu gün için kayıt yok.</Text>
          ) : (
            items.map((i) => (
              <View key={i.key} style={{ flexDirection: 'row', gap: t.space[2], alignItems: 'center' }}>
                <Icon
                  name={i.isTask ? (i.done ? 'checkmark-circle' : 'ellipse-outline') : 'remove'}
                  size={16}
                  color={i.isTask && i.done ? t.c.success : t.c.muted}
                />
                <Text
                  style={[
                    tx(t, 'base', i.isTask && i.done ? t.c.muted : t.c.text),
                    { flex: 1, textDecorationLine: i.isTask && i.done ? 'line-through' : 'none' },
                  ]}
                >
                  {i.text}
                </Text>
              </View>
            ))
          )}
          <View style={{ flexDirection: 'row', gap: t.space[2], marginVertical: t.space[3] }}>
            <Button
              label="Günü aç"
              icon="create-outline"
              onPress={() => nav.push({ name: 'day', date: selected })}
              style={{ flex: 1 }}
            />
            <Button
              label="Haftasına git"
              variant="secondary"
              onPress={() => nav.showWeek(selected)}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

// ---------- Notlar ----------

const KIND_ICON: Record<NoteKind, React.ComponentProps<typeof Icon>['name']> = {
  note: 'document-text-outline',
  bulleted: 'list-outline',
  numbered: 'reorder-four-outline',
};

const KIND_LABEL: Record<NoteKind, string> = {
  note: 'Düz not',
  bulleted: 'Madde işaretli liste',
  numbered: 'Numaralı liste',
};

export function NotesScreen() {
  const t = useTheme();
  const nav = useNav();
  const { store, update } = useStore();
  const notes = useMemo(
    () => [...store.notes].sort((a, b) => b.updatedAt - a.updatedAt),
    [store.notes],
  );

  const create = () => {
    const note: Note = { id: newId(), title: '', body: '', kind: 'note', updatedAt: Date.now() };
    update((s) => saveNote(s, note));
    nav.push({ name: 'note', id: note.id });
  };

  return (
    <Screen bottomInset={false}>
      <TopBar
        title="Notlar"
        right={<View style={{ flexDirection: 'row' }}><IconButton name="globe-outline" label="Wikipedia" onPress={() => nav.push({ name: 'wiki' })} color={t.c.accent} /><IconButton name="add" label="Yeni not" onPress={create} color={t.c.accent} /></View>}
      />
      <FlatList
        data={notes}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ paddingBottom: t.space[6] }}
        ListEmptyComponent={
          <EmptyState
            icon="document-text-outline"
            text="Tarihe bağlı olmayan düşünceleriniz ve listeleriniz burada durur."
            action={<Button label="İlk notu yaz" icon="add" onPress={create} />}
          />
        }
        renderItem={({ item }) => {
          const preview = noteLines(item).filter((l) => l.trim()).slice(0, 2).join('  ');
          return (
            <Pressable
              onPress={() => nav.push({ name: 'note', id: item.id })}
              accessibilityRole="button"
              accessibilityLabel={`${item.title || 'Adsız not'}. ${preview}`}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', gap: t.space[3],
                paddingHorizontal: t.space[4], paddingVertical: t.space[3],
                borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.c.border,
                backgroundColor: pressed ? t.c.surface : 'transparent',
              })}
            >
              <Icon name={KIND_ICON[item.kind]} />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={[tx(t, 'base'), { fontWeight: '600' }]}>
                  {item.title || 'Adsız not'}
                </Text>
                {preview ? (
                  <Text numberOfLines={1} style={tx(t, 'sm', t.c.muted)}>{preview}</Text>
                ) : null}
              </View>
              <Icon name="chevron-forward" size={18} />
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

export function NoteScreen({ id }: { id: string }) {
  const t = useTheme();
  const nav = useNav();
  const { store, update } = useStore();
  const note = store.notes.find((n) => n.id === id);
  const [kindSheet, setKindSheet] = useState(false);

  // Boş bırakılan not, ekrandan çıkarken silinir.
  const latest = useRef(note);
  latest.current = note;
  useEffect(() => () => {
    const n = latest.current;
    if (n && !n.title.trim() && !n.body.trim()) update((s) => deleteNote(s, n.id));
  }, [update]);

  if (!note) {
    return (
      <Screen>
        <TopBar title="Not" onBack={nav.pop} />
        <EmptyState icon="alert-circle-outline" text="Bu not artık yok." />
      </Screen>
    );
  }

  const patch = (p: Partial<Note>) =>
    update((s) => saveNote(s, { ...note, ...p, updatedAt: Date.now() }));

  const remove = () =>
    Alert.alert('Not silinsin mi?', 'Bu işlem geri alınamaz.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil', style: 'destructive',
        onPress: () => {
          update((s) => deleteNote(s, note.id));
          nav.pop();
        },
      },
    ]);

  return (
    <Screen>
      <TopBar
        title=""
        onBack={nav.pop}
        left={<View style={{ flex: 1 }} />}
        right={
          <>
            <IconButton
              name={KIND_ICON[note.kind]}
              label={`Not türü: ${KIND_LABEL[note.kind]}`}
              onPress={() => setKindSheet(true)}
            />
            <IconButton name="trash-outline" label="Notu sil" onPress={remove} color={t.c.danger} />
          </>
        }
      />
      <TextInput
        value={note.title}
        onChangeText={(title) => patch({ title })}
        placeholder="Başlık"
        placeholderTextColor={t.c.muted}
        accessibilityLabel="Not başlığı"
        maxLength={120}
        style={[tx(t, 'xl'), { paddingHorizontal: t.space[4], paddingVertical: t.space[2] }]}
      />
      <Divider />
      <TextInput
        value={note.body}
        onChangeText={(body) => patch({ body })}
        placeholder={note.kind === 'note' ? 'Yazmaya başlayın…' : 'Her satıra bir madde yazın…'}
        placeholderTextColor={t.c.muted}
        accessibilityLabel="Not metni"
        multiline
        autoFocus={!note.title && !note.body}
        textAlignVertical="top"
        style={[tx(t, 'base'), { flex: 1, padding: t.space[4] }]}
      />
      {note.kind !== 'note' && note.body.trim() ? (
        <View
          style={{
            maxHeight: '35%', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.c.border,
            backgroundColor: t.c.surface,
          }}
        >
          <ScrollView contentContainerStyle={{ padding: t.space[4] }}>
            <Text style={[tx(t, 'xs', t.c.muted), { marginBottom: t.space[1] }]}>GÖRÜNÜM</Text>
            {noteLines(note).map((l, i) => (
              <Text key={i} style={tx(t, 'base')}>{l}</Text>
            ))}
          </ScrollView>
        </View>
      ) : null}
      <Sheet visible={kindSheet} onClose={() => setKindSheet(false)} title="Not türü">
        {(Object.keys(KIND_LABEL) as NoteKind[]).map((k) => (
          <OptionRow
            key={k}
            label={KIND_LABEL[k]}
            selected={note.kind === k}
            onPress={() => {
              patch({ kind: k });
              setKindSheet(false);
            }}
          />
        ))}
      </Sheet>
    </Screen>
  );
}

// ---------- Hafta notu ----------

export function WeekNoteScreen({ weekKey, title }: { weekKey: ISODate; title: string }) {
  const t = useTheme();
  const nav = useNav();
  const { store, update } = useStore();
  return (
    <Screen>
      <TopBar title={`Hafta notu · ${title}`} onBack={nav.pop} />
      <Divider />
      <TextInput
        value={store.weekNotes[weekKey] ?? ''}
        onChangeText={(v) => update((s) => setWeekNote(s, weekKey, v))}
        placeholder="Bu haftanın hedefleri, aklınızdakiler…"
        placeholderTextColor={t.c.muted}
        accessibilityLabel="Hafta notu"
        multiline
        autoFocus
        textAlignVertical="top"
        maxLength={4000}
        style={[tx(t, 'base'), { flex: 1, padding: t.space[4] }]}
      />
    </Screen>
  );
}

// ---------- Arama ----------

export function SearchScreen() {
  const t = useTheme();
  const nav = useNav();
  const { store } = useStore();
  const [q, setQ] = useState('');
  const hits = useMemo(() => search(store, q), [store, q]);

  return (
    <Screen>
      <TopBar title="Ara" onBack={nav.pop} />
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', marginHorizontal: t.space[3],
          marginBottom: t.space[2], paddingLeft: t.space[3], borderRadius: t.radius.md,
          borderWidth: 1, borderColor: t.c.borderInput, backgroundColor: t.c.raised,
        }}
      >
        <Icon name="search" size={18} />
        <TextInput
          value={q}
          onChangeText={setQ}
          autoFocus
          placeholder="Kayıtlarda ve notlarda arayın"
          placeholderTextColor={t.c.muted}
          accessibilityLabel="Arama metni"
          returnKeyType="search"
          style={[tx(t, 'base'), { flex: 1, minHeight: t.size.touch, paddingHorizontal: t.space[2] }]}
        />
        {q ? <IconButton name="close-circle" label="Aramayı temizle" onPress={() => setQ('')} /> : null}
      </View>
      <FlatList
        data={hits}
        keyExtractor={(h) => h.key}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          q.trim() ? (
            <EmptyState icon="search-outline" text={`“${q.trim()}” için sonuç bulunamadı.`} />
          ) : (
            <EmptyState icon="search-outline" text="Aramak için bir kelime yazın." />
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              if (item.type === 'note') nav.push({ name: 'note', id: item.id });
              else if (item.type === 'rec') nav.push({ name: 'recurrences' });
              else if (item.type === 'weeknote') nav.showWeek(item.date!);
              else {
                nav.setAnchor(item.date!);
                nav.push({ name: 'day', date: item.date! });
              }
            }}
            accessibilityRole="button"
            style={({ pressed }) => ({
              paddingHorizontal: t.space[4], paddingVertical: t.space[3],
              borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.c.border,
              backgroundColor: pressed ? t.c.surface : 'transparent',
            })}
          >
            <Text numberOfLines={2} style={tx(t, 'base')}>{item.text}</Text>
            <Text style={tx(t, 'sm', t.c.muted)}>
              {item.type === 'entry' ? formatLong(item.date!)
                : item.type === 'rec' ? `${item.label} · ${formatShort(item.date!)} tarihinden beri`
                : item.label}
            </Text>
          </Pressable>
        )}
      />
    </Screen>
  );
}

// ---------- Tekrarlayan kayıtlar ----------

export function RecurrencesScreen() {
  const t = useTheme();
  const nav = useNav();
  const { store, update } = useStore();
  const [editId, setEditId] = useState<string | null>(null);
  const editing = store.recurrences.find((r) => r.id === editId);

  const remove = (id: string, text: string) =>
    Alert.alert('Tekrar silinsin mi?', `“${text}” tüm günlerden kaldırılacak.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => update((s) => deleteRecurrence(s, id)) },
    ]);

  return (
    <Screen>
      <TopBar title="Tekrarlayan kayıtlar" onBack={nav.pop} />
      <FlatList
        data={store.recurrences}
        keyExtractor={(r) => r.id}
        ListEmptyComponent={
          <EmptyState
            icon="repeat"
            text="Henüz tekrarlayan kayıt yok. Bir kaydın seçeneklerinden “Tekrarla”ya dokunarak ekleyebilirsiniz."
          />
        }
        renderItem={({ item }) => (
          <View
            style={{
              flexDirection: 'row', alignItems: 'center', paddingLeft: t.space[4],
              borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.c.border,
            }}
          >
            <Pressable
              onPress={() => setEditId(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`${item.text}, ${RULE_LABEL[item.rule]}`}
              accessibilityHint="Sıklığı değiştirmek için dokunun"
              style={{ flex: 1, paddingVertical: t.space[3] }}
            >
              <Text style={tx(t, 'base')}>{item.text}</Text>
              <Text style={tx(t, 'sm', t.c.muted)}>
                {RULE_LABEL[item.rule]}{item.reminderAt ? ` · ${item.reminderAt}` : ''} · {formatShort(item.startDate)} {parts(item.startDate).y} tarihinden beri
              </Text>
            </Pressable>
            <IconButton
              name="trash-outline"
              label={`${item.text} tekrarını sil`}
              color={t.c.danger}
              onPress={() => remove(item.id, item.text)}
            />
          </View>
        )}
      />
      <Sheet visible={!!editing} onClose={() => setEditId(null)} title="Ne sıklıkla tekrarlansın?">
        {editing
          ? (Object.keys(RULE_LABEL) as Rule[]).map((r) => (
              <OptionRow
                key={r}
                label={RULE_LABEL[r]}
                selected={editing.rule === r}
                onPress={() => {
                  update((s) => updateRecurrence(s, editing.id, { rule: r }));
                  setEditId(null);
                }}
              />
            ))
          : null}
      </Sheet>
    </Screen>
  );
}
