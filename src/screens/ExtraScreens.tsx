// Telefon takviminden içe aktarma ve gizlilik ekranları.

import * as Calendar from 'expo-calendar';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { APP_NAME } from '../brand';
import { toCalendarEvent } from '../lib/calendar';
import { ISODate, addDays, todayISO } from '../lib/dates';
import { importCalendarEvents } from '../lib/model';
import { useNav } from '../nav';
import { useStore } from '../store';
import { tx, useTheme } from '../theme';
import { Button, EmptyState, Icon, OptionRow, Screen, SectionTitle, TopBar } from '../ui';

const RANGES: { days: number; label: string }[] = [
  { days: 30, label: 'Önümüzdeki 30 gün' },
  { days: 90, label: 'Önümüzdeki 3 ay' },
  { days: 365, label: 'Önümüzdeki 1 yıl' },
];

type Cal = { id: string; title: string; color?: string; account: string };

export function CalendarImportScreen() {
  const t = useTheme();
  const nav = useNav();
  const { update } = useStore();
  const [state, setState] = useState<'loading' | 'denied' | 'ready' | 'error'>('loading');
  const [cals, setCals] = useState<Cal[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [range, setRange] = useState(30);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setState('loading');
    try {
      const perm = await Calendar.requestCalendarPermissions();
      if (!perm.granted) {
        setState('denied');
        return;
      }
      const list = await Calendar.getCalendars();
      const mapped = list.map((c) => ({
        id: c.id, title: c.title || 'Adsız takvim', color: c.color,
        account: c.source?.name ?? '',
      }));
      setCals(mapped);
      setPicked(new Set(mapped.map((c) => c.id)));
      setState('ready');
    } catch {
      setState('error');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };

  const run = async () => {
    if (busy || picked.size === 0) return;
    setBusy(true);
    try {
      const today = todayISO();
      const [y, m, d] = today.split('-').map(Number);
      const from = new Date(y, m - 1, d, 0, 0, 0);
      const toIso: ISODate = addDays(today, range);
      const [ty, tm, td] = toIso.split('-').map(Number);
      const to = new Date(ty, tm - 1, td, 23, 59, 59);
      const events = await Calendar.listEvents([...picked], from, to);
      const converted = events.map((e) => toCalendarEvent(e));
      let added = 0;
      let skipped = 0;
      update((s) => {
        const res = importCalendarEvents(s, converted, Date.now());
        added = res.added;
        skipped = res.skipped;
        return res.store;
      });
      Alert.alert(
        'Takvimden alındı',
        added === 0 && skipped === 0
          ? 'Seçilen aralıkta etkinlik bulunamadı.'
          : `${added} kayıt eklendi.${skipped ? ` ${skipped} etkinlik daha önce alındığı için atlandı.` : ''}`,
        [{ text: 'Tamam', onPress: nav.pop }],
      );
    } catch {
      Alert.alert('Takvim okunamadı', 'Etkinlikler alınırken bir sorun oluştu. Tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar title="Takvimden al" onBack={nav.pop} />
      {state === 'loading' ? (
        <EmptyState icon="calendar-outline" text="Takvimler okunuyor…" />
      ) : state === 'denied' ? (
        <EmptyState
          icon="lock-closed-outline"
          text="Takvime erişim izni verilmedi. İzin verirseniz etkinlikler deftere kayıt olarak kopyalanır; takviminiz değiştirilmez."
          action={
            <View style={{ gap: t.space[2] }}>
              <Button label="Tekrar dene" onPress={() => void load()} />
              <Button label="Telefon ayarlarını aç" variant="secondary" onPress={() => void Linking.openSettings()} />
            </View>
          }
        />
      ) : state === 'error' ? (
        <EmptyState
          icon="alert-circle-outline"
          text="Takvimler okunamadı."
          action={<Button label="Tekrar dene" onPress={() => void load()} />}
        />
      ) : cals.length === 0 ? (
        <EmptyState icon="calendar-clear-outline" text="Bu telefonda takvim bulunamadı." />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: t.space[6] }}>
          <Text style={[tx(t, 'base', t.c.muted), { paddingHorizontal: t.space[4], paddingTop: t.space[2] }]}>
            Etkinlikler deftere kayıt olarak kopyalanır. Takviminiz değiştirilmez, aynı etkinlik iki kez eklenmez.
          </Text>
          <SectionTitle>Takvimler</SectionTitle>
          {cals.map((c) => {
            const on = picked.has(c.id);
            return (
              <Pressable
                key={c.id}
                onPress={() => toggle(c.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${c.title}${c.account ? ', ' + c.account : ''}`}
                style={({ pressed }) => ({
                  minHeight: t.size.bar, flexDirection: 'row', alignItems: 'center', gap: t.space[3],
                  paddingHorizontal: t.space[4], backgroundColor: pressed ? t.c.surface : 'transparent',
                })}
              >
                <Icon name={on ? 'checkbox' : 'square-outline'} color={on ? t.c.accent : t.c.borderInput} />
                <View style={{ flex: 1, paddingVertical: t.space[2] }}>
                  <Text style={tx(t, 'base')}>{c.title}</Text>
                  {c.account ? <Text style={tx(t, 'sm', t.c.muted)}>{c.account}</Text> : null}
                </View>
              </Pressable>
            );
          })}
          <SectionTitle>Aralık</SectionTitle>
          {RANGES.map((r) => (
            <OptionRow key={r.days} label={r.label} selected={range === r.days} onPress={() => setRange(r.days)} />
          ))}
          <View style={{ padding: t.space[4] }}>
            <Button
              label={busy ? 'Alınıyor…' : 'Etkinlikleri al'}
              icon="download-outline"
              onPress={() => void run()}
              disabled={busy || picked.size === 0}
            />
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

export function PrivacyScreen() {
  const t = useTheme();
  const nav = useNav();
  const P = ({ children }: { children: string }) => (
    <Text style={[tx(t, 'base'), { marginBottom: t.space[3] }]}>{children}</Text>
  );
  const H = ({ children }: { children: string }) => (
    <Text style={[tx(t, 'lg'), { marginTop: t.space[3], marginBottom: t.space[2] }]}>{children}</Text>
  );
  return (
    <Screen>
      <TopBar title="Gizlilik" onBack={nav.pop} />
      <ScrollView contentContainerStyle={{ padding: t.space[4] }}>
        <P>{`${APP_NAME} hiçbir kişisel veri toplamaz, hiçbir sunucuya veri göndermez. Uygulamanın internet izni yoktur.`}</P>
        <H>Verileriniz nerede?</H>
        <P>Yazdığınız her şey yalnızca bu telefonda, uygulamanın kendi depolama alanında durur. Uygulamayı silerseniz veriler de silinir; önce Ayarlar &gt; Yedekleme bölümünden yedek alın.</P>
        <H>Kullanılan izinler</H>
        <P>Bildirimler: hatırlatıcıları göstermek için. Kesin alarm ve açılışta başlatma: telefon yeniden başladığında da hatırlatıcıların zamanında gelmesi için.</P>
        <P>Takvim (yalnızca okuma): siz "Takvimden al" dediğinizde etkinlikleri deftere kopyalamak için. Takviminize yazılmaz.</P>
        <P>Parmak izi / yüz: şifre kilidini açmak için. Biyometrik bilgi uygulamaya gelmez; doğrulamayı telefon yapar.</P>
        <H>Şifre</H>
        <P>Şifreniz düz metin olarak saklanmaz; yalnızca tuzlanmış özeti tutulur. Yedek dosyalarına şifre girmez.</P>
        <H>Paylaşım</H>
        <P>Yedek, PDF ve CSV dosyaları yalnızca siz paylaş dediğinizde ve sizin seçtiğiniz uygulamaya gider.</P>
      </ScrollView>
    </Screen>
  );
}
