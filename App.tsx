import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, AppState, BackHandler, Pressable, StyleSheet, Text, View, useColorScheme,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ISODate, todayISO } from './src/lib/dates';
import { Nav, NavContext, Route, Tab } from './src/nav';
import { initNotifications, syncRecurringReminders } from './src/notify';
import { CalendarImportScreen, PrivacyScreen } from './src/screens/ExtraScreens';
import { DayView } from './src/screens/DayView';
import {
  MonthScreen, NoteScreen, NotesScreen, RecurrencesScreen, SearchScreen, WeekNoteScreen,
} from './src/screens/MainScreens';
import {
  BackupScreen, DesignScreen, LockScreen, PinSetScreen, SettingsScreen,
} from './src/screens/SettingsScreens';
import { WeekScreen } from './src/screens/WeekScreen';
import { ProgramScreen, seedMyProgram } from './src/screens/Eco3';
import { SchoolScreen } from './src/screens/School';
import { KopruScreen } from './src/screens/Kopru';
import { useKopru } from './src/kopruSync';
import { useRotaAuto } from './src/rotaAuto';
import { CategoriesScreen, ImportantScreen, ReviewScreen, TemplatesScreen, YearScreen } from './src/screens/Defter2';
import { StoreProvider, useStore } from './src/store';
import { ThemeContext, makeTheme, tx, useTheme } from './src/theme';
import { Icon, IconName } from './src/ui';

initNotifications();

const TABS: { id: Tab; label: string; icon: IconName; iconOn: IconName }[] = [
  { id: 'week', label: 'Hafta', icon: 'book-outline', iconOn: 'book' },
  { id: 'today', label: 'Bugün', icon: 'today-outline', iconOn: 'today' },
  { id: 'month', label: 'Ay', icon: 'calendar-outline', iconOn: 'calendar' },
  { id: 'notes', label: 'Notlar', icon: 'document-text-outline', iconOn: 'document-text' },
];

function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row', backgroundColor: t.c.surface, paddingBottom: insets.bottom,
        borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.c.border,
      }}
    >
      {TABS.map((x) => {
        const on = x.id === tab;
        return (
          <Pressable
            key={x.id}
            onPress={() => onChange(x.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={x.label}
            style={{ flex: 1, height: t.size.tab, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name={on ? x.iconOn : x.icon} color={on ? t.c.accent : t.c.muted} />
            <Text style={[tx(t, 'xs', on ? t.c.accent : t.c.muted), { marginTop: 2 }]}>{x.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Root() {
  const { store, loadError, update } = useStore();
  const rotaMsg = useRotaAuto(store, update);
  useKopru(store, update);

  // Ders programı + takım çalışması + çalışma planı: ilk açılışta bir kez kendiliğinden kurulur.
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || store.settings.programSeeded) return;
    seeded.current = true;
    if (store.recurrences.some((r) => r.text.includes('🎓 '))) { update((s) => ({ ...s, settings: { ...s.settings, programSeeded: true } })); return; }
    let n = 0;
    update((s) => { const r = seedMyProgram(s); n = r.n; return r.store; });
    setTimeout(() => Alert.alert('Ders programın kuruldu', `${n} haftalık blok yerleşti: dersler (9 Ocak'a kadar), takım çalışması (Pzt–Cum 18:00–19:45, Cmt 10:00–13:00; finallerde ara) ve alttan derslere öncelikli çalışma blokları. Hafta sayfasında görürsün.`), 600);
  }, [store.settings.programSeeded, store.recurrences, update]);
  const systemDark = useColorScheme() === 'dark';
  const theme = useMemo(() => makeTheme(store.settings, systemDark), [store.settings, systemDark]);

  const [tab, setTab] = useState<Tab>('week');
  const [stack, setStack] = useState<Route[]>([]);
  const [anchor, setAnchor] = useState<ISODate>(todayISO());
  const [today, setToday] = useState<ISODate>(todayISO());
  const hasPin = !!store.settings.pinHash;
  const [locked, setLocked] = useState(hasPin);
  const hasPinRef = useRef(hasPin);
  hasPinRef.current = hasPin;

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.c.bg);
  }, [theme.c.bg]);

  // Tekrarlayan kayıtların hatırlatıcıları: tekrar değişince ve her gün ilk açılışta pencereyi kaydır.
  useEffect(() => {
    const id = setTimeout(() => void syncRecurringReminders(store.recurrences).catch(() => {}), 800);
    return () => clearTimeout(id);
  }, [store.recurrences, today]);

  useEffect(() => {
    if (loadError) {
      Alert.alert(
        'Kayıtlı veriler okunamadı',
        'Uygulama boş açıldı ve eski verinin üzerine yazılmayacak. Elinizde bir yedek varsa Ayarlar > Yedekleme bölümünden geri yükleyebilirsiniz.',
      );
    }
  }, [loadError]);

  // Arka plana geçince kilitle; öne gelince "bugün"ü tazele.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' && hasPinRef.current) setLocked(true);
      if (state === 'active') setToday(todayISO());
    });
    return () => sub.remove();
  }, []);

  const push = useCallback((r: Route) => setStack((s) => [...s, r]), []);
  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const showWeek = useCallback((d: ISODate) => {
    setAnchor(d);
    setStack([]);
    setTab('week');
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (locked) return false;
      if (stack.length > 0) {
        pop();
        return true;
      }
      if (tab !== 'week') {
        setTab('week');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [locked, stack.length, tab, pop]);

  const nav: Nav = useMemo(
    () => ({ tab, setTab, push, pop, anchor, setAnchor, showWeek }),
    [tab, push, pop, anchor, showWeek],
  );

  const top = stack[stack.length - 1];

  let screen: React.ReactNode;
  if (locked && hasPin) {
    screen = <LockScreen onUnlock={() => setLocked(false)} />;
  } else if (top) {
    switch (top.name) {
      case 'day':
        screen = <DayView key={top.date} date={top.date} onBack={pop} />;
        break;
      case 'weeknote':
        screen = <WeekNoteScreen weekKey={top.key} title={top.title} />;
        break;
      case 'note':
        screen = <NoteScreen key={top.id} id={top.id} />;
        break;
      case 'search':
        screen = <SearchScreen />;
        break;
      case 'settings':
        screen = <SettingsScreen />;
        break;
      case 'recurrences':
        screen = <RecurrencesScreen />;
        break;
      case 'backup':
        screen = <BackupScreen />;
        break;
      case 'design':
        screen = <DesignScreen />;
        break;
      case 'pin':
        screen = <PinSetScreen />;
        break;
      case 'calendar':
        screen = <CalendarImportScreen />;
        break;
      case 'privacy':
        screen = <PrivacyScreen />;
        break;
      case 'year':
        screen = <YearScreen />;
        break;
      case 'important':
        screen = <ImportantScreen />;
        break;
      case 'review':
        screen = <ReviewScreen key={top.date} date={top.date} />;
        break;
      case 'categories':
        screen = <CategoriesScreen />;
        break;
      case 'templates':
        screen = <TemplatesScreen />;
        break;
      case 'program':
        screen = <ProgramScreen />;
        break;
      case 'school':
        screen = <SchoolScreen />;
        break;
      case 'kopru':
        screen = <KopruScreen />;
        break;
    }
  } else {
    screen = (
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          {tab === 'week' ? <WeekScreen /> : null}
          {tab === 'today' ? <DayView key={today} date={today} title={store.settings.userName?.trim() ? `Merhaba, ${store.settings.userName.trim()}` : 'Bugün'} showSort /> : null}
          {tab === 'month' ? <MonthScreen /> : null}
          {tab === 'notes' ? <NotesScreen /> : null}
        </View>
        <TabBar tab={tab} onChange={setTab} />
      </View>
    );
  }

  return (
    <ThemeContext.Provider value={theme}>
      <NavContext.Provider value={nav}>
        <View style={{ flex: 1, backgroundColor: theme.c.bg }}>
          <StatusBar style={theme.dark ? 'light' : 'dark'} />
          {screen}
          {rotaMsg ? (
            <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: 96, padding: 14, borderRadius: 14, backgroundColor: theme.c.text }}>
              <Text style={tx(theme, 'sm', theme.c.bg)}>{rotaMsg}</Text>
            </View>
          ) : null}
        </View>
      </NavContext.Provider>
    </ThemeContext.Provider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Root />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
