// Ayarlar, tasarım, yedekleme ve kilit ekranları.

import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, Text, Vibration, View } from 'react-native';
import {
  ISODate, MONTHS, daysInMonth, formatLong, parts, toISO, todayISO, weekDates, weekTitle,
} from '../lib/dates';
import {
  Settings, Store, ThemeMode, addDaysRange, escapeHtml, exportBackup, importBackup,
  itemsForDate, toCSV, updateEntry,
} from '../lib/model';
import { APP_NAME, APP_VERSION, BACKUP_FILE_PREFIX } from '../brand';
import { isSealed, seal, unseal } from '../lib/seal';
import { weekSummary } from '../lib/defter';
import { DAYS_SHORT, dayOfWeek, formatShort, weekKey } from '../lib/dates';
import { TextInput } from 'react-native';
import { inputStyle } from './Defter2';
import { useNav } from '../nav';
import {
  cancelAllReminders, forgetRecurringPlans, scheduleReminder, syncRecurringReminders,
} from '../notify';
import { useStore } from '../store';
import { rotaReady, syncRota } from '../lib/ecosync';
import { DESIGNS, FONTS, FONT_SCALES, designColors, tx, useTheme } from '../theme';
import {
  Button, Icon, OptionRow, Screen, SectionTitle, SettingRow, Sheet, TopBar,
} from '../ui';


const PAPERS: Settings['paper'][] = ['lined', 'dotted', 'grid', 'plain'];
const PAPER_LABEL: Record<Settings['paper'], string> = { lined: 'Çizgili', dotted: 'Noktalı', grid: 'Kareli', plain: 'Düz' };

const THEME_LABEL: Record<ThemeMode, string> = {
  system: 'Telefonla aynı',
  light: 'Açık',
  dark: 'Koyu',
};

const FIRST_DAYS: { value: Settings['firstDayOfWeek']; label: string }[] = [
  { value: 1, label: 'Pazartesi' },
  { value: 0, label: 'Pazar' },
  { value: 6, label: 'Cumartesi' },
];

type Picker = 'theme' | 'font' | 'scale' | 'firstDay' | 'layout' | null;

export async function hashPin(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

function backupHint(last: number | null): string {
  if (!last) return 'Henüz yedek alınmadı';
  const days = Math.floor((Date.now() - last) / 86400000);
  return days <= 0 ? 'Son yedek: bugün' : `Son yedek: ${days} gün önce`;
}

// ---------- Ayarlar ----------

export function SettingsScreen() {
  const t = useTheme();
  const nav = useNav();
  const { store, update } = useStore();
  const s = store.settings;
  const [picker, setPicker] = useState<Picker>(null);
  const [bioReady, setBioReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const ok = (await LocalAuthentication.hasHardwareAsync()) &&
          (await LocalAuthentication.isEnrolledAsync());
        if (alive) setBioReady(ok);
      } catch {
        if (alive) setBioReady(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const set = (patch: Partial<Settings>) =>
    update((st) => ({ ...st, settings: { ...st.settings, ...patch } }));

  const togglePin = (on: boolean) => {
    if (on) {
      nav.push({ name: 'pin' });
      return;
    }
    Alert.alert('Kilit kaldırılsın mı?', 'Uygulama artık şifre sormadan açılacak.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Kaldır', style: 'destructive',
        onPress: () => set({ pinHash: null, pinSalt: null, biometric: false }),
      },
    ]);
  };

  const design = DESIGNS.find((d) => d.id === s.designId) ?? DESIGNS[0];
  const font = FONTS.find((f) => f.id === s.fontId) ?? FONTS[0];
  const scale = FONT_SCALES.find((f) => f.value === s.fontScale) ?? FONT_SCALES[1];
  const firstDay = FIRST_DAYS.find((f) => f.value === s.firstDayOfWeek) ?? FIRST_DAYS[0];

  return (
    <Screen>
      <TopBar title="Ayarlar" onBack={nav.pop} />
      <ScrollView contentContainerStyle={{ paddingBottom: t.space[6] }}>
        <SectionTitle>Sen</SectionTitle>
        <View style={{ paddingHorizontal: t.space[4], paddingBottom: t.space[2] }}>
          <TextInput value={s.userName ?? ''} onChangeText={(v) => set({ userName: v.slice(0, 24) })} placeholder="Adın (Bugün sayfasında selamlanırsın)"
            placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t)]} />
        </View>

        <SectionTitle>Görünüm</SectionTitle>
        <SettingRow icon="contrast-outline" label="Tema" value={THEME_LABEL[s.theme]} onPress={() => setPicker('theme')} />
        <SettingRow icon="color-palette-outline" label="Sayfa tasarımı" value={design.name} onPress={() => nav.push({ name: 'design' })} />
        <SettingRow icon="text-outline" label="Yazı tipi" value={font.name} onPress={() => setPicker('font')} />
        <SettingRow icon="resize-outline" label="Yazı boyutu" value={scale.name} onPress={() => setPicker('scale')} />
        <SettingRow icon="reader-outline" label="Kâğıt dokusu" value={PAPER_LABEL[s.paper]}
          onPress={() => set({ paper: PAPERS[(PAPERS.indexOf(s.paper) + 1) % PAPERS.length] })} />
        <SettingRow icon="sunny-outline" label="Beyaz kâğıt" hint="Kapalıyken krem kâğıt" toggle={s.paperTone === 'white'} onToggle={(v) => set({ paperTone: v ? 'white' : 'cream' })} />
        <SettingRow icon="pencil-outline" label="Defter yazı tipi (Gelasio)" hint="Kayıtlar el yazısı tonunda; arayüz Inter" toggle={s.handFont} onToggle={(v) => set({ handFont: v })} />
        <SettingRow icon="book-outline" label="Sayfa çevirme animasyonu" hint="Kapalıyken haftalar düz geçer (azaltılmış hareket)" toggle={!s.reduceMotion} onToggle={(v) => set({ reduceMotion: !v })} />

        <SectionTitle>Planlama</SectionTitle>
        <SettingRow icon="pricetags-outline" label="Kategoriler" value={String(store.categories.length)} onPress={() => nav.push({ name: 'categories' })} />
        <SettingRow icon="star-outline" label="Önemli günler" value={store.important.length ? String(store.important.length) : undefined} onPress={() => nav.push({ name: 'important' })} />
        <SettingRow icon="grid-outline" label="Yıl görünümü" onPress={() => nav.push({ name: 'year' })} />
        <SettingRow icon="school-outline" label="Şablonlar" hint="Ders programı, sınav haftası, tatil haftası" onPress={() => nav.push({ name: 'templates' })} />
        <SettingRow icon="ribbon-outline" label="Haftalık değerlendirme" hint="Pazar ritüeli, alışkanlık ızgarası, toplu taşıma" onPress={() => nav.push({ name: 'review', date: nav.anchor })} />

        <SettingRow icon="cloud-outline" label="Köprü · Claude" hint="Bulut eşitleme: Claude'la eklenen planlar ve teslimler" onPress={() => nav.push({ name: 'kopru' })} />
        <SettingRow icon="ribbon-outline" label="Okul: teslimler ve not ortalaması" hint="Ödev/proje/sınav geri sayımı, finalden kaç lazım, takvime aktar" onPress={() => nav.push({ name: 'school' })} />
        <SettingRow icon="school-outline" label="Ders programı → çalışma planı" hint="Dersler, takım çalışması ve alttan derslere öncelikli çalışma blokları" onPress={() => nav.push({ name: 'program' })} />
        <SettingRow icon="flash-outline" label="Rota ile otomatik eşitle" hint="Rota'ya eklenen saatli görev hemen o güne ve saate yazılır, bildirim kurulur" toggle={s.rotaAuto !== false} onToggle={(v) => set({ rotaAuto: v })} />
        <SettingRow icon="sync-outline" label="Rota ile görev eşitle"
          hint={rotaReady() ? 'Rota görevleri deftere, defterdeki görevler Rota\'ya; tamamlananlar iki yönde' : 'Rota yüklü değil'}
          onPress={async () => {
            if (!rotaReady()) { Alert.alert('Rota bulunamadı', 'Önce Kasa\'dan Rota\'yı kur.'); return; }
            const r = await syncRota(store, todayISO(), Date.now());
            if (r.error) { Alert.alert('Eşitlenemedi', r.error.includes('Ekosistem') ? 'Rota\'yı güncelle (2.1.1 ve sonrası Açık Defter\'e izin verir).' : r.error); return; }
            update(() => r.store);
            Alert.alert('Rota ile eşitlendi', `${r.imported} görev geldi · ${r.updated} güncellendi · ${r.sent} görev Rota\'ya gitti`);
          }} />

        <SectionTitle>Takvim</SectionTitle>
        <SettingRow icon="calendar-outline" label="Haftanın ilk günü" value={firstDay.label} onPress={() => setPicker('firstDay')} />
        <SettingRow
          icon="albums-outline"
          label="Hafta sayfası düzeni"
          value={s.weekLayout === 'twoDay' ? 'İki gün' : 'Yedi gün'}
          onPress={() => setPicker('layout')}
        />
        <SettingRow
          icon="time-outline"
          label="Saate göre sırala"
          hint="“14:30 Toplantı” gibi saatle başlayan kayıtlar gün içinde saat sırasına dizilir"
          toggle={s.autoTimeSort}
          onToggle={(v) => set({ autoTimeSort: v })}
        />
        <SettingRow
          icon="repeat"
          label="Tekrarlayan kayıtlar"
          value={store.recurrences.length ? String(store.recurrences.length) : undefined}
          onPress={() => nav.push({ name: 'recurrences' })}
        />

        <SectionTitle>Güvenlik</SectionTitle>
        <SettingRow
          icon="lock-closed-outline"
          label="Şifre ile kilitle"
          hint="Uygulama açılırken 4 haneli şifre sorar"
          toggle={!!s.pinHash}
          onToggle={togglePin}
        />
        {s.pinHash && bioReady ? (
          <SettingRow
            icon="finger-print-outline"
            label="Parmak izi veya yüz ile aç"
            toggle={s.biometric}
            onToggle={(v) => set({ biometric: v })}
          />
        ) : null}

        <SectionTitle>Veri</SectionTitle>
        <SettingRow
          icon="cloud-download-outline"
          label="Yedekleme ve dışa aktarma"
          hint={backupHint(s.lastBackupAt)}
          onPress={() => nav.push({ name: 'backup' })}
        />
        {Platform.OS === 'android' ? (
          <SettingRow
            icon="calendar-number-outline"
            label="Telefon takviminden al"
            hint="Etkinlikleri deftere kopyalar"
            onPress={() => nav.push({ name: 'calendar' })}
          />
        ) : null}
        <SettingRow icon="shield-checkmark-outline" label="Gizlilik" onPress={() => nav.push({ name: 'privacy' })} />

        {Platform.OS === 'android' ? (
          <>
            <SectionTitle>Güncelleme</SectionTitle>
            <SettingRow
              icon="cloud-done-outline"
              label={`Sürüm ${APP_VERSION}`}
              hint="Güncellemeler Kasa uygulamasından yapılır (Açık Defter internete bağlanmaz)"
              onPress={openKasa}
            />
          </>
        ) : null}

        <Text style={[tx(t, 'sm', t.c.muted), { textAlign: 'center', marginTop: t.space[6] }]}>
          {`${APP_NAME} ${APP_VERSION}\nTüm özellikler ücretsiz. Abonelik, reklam ve kilitli tarih yok.\nVerileriniz yalnızca bu telefonda durur.`}
        </Text>
      </ScrollView>

      <Sheet visible={picker === 'theme'} onClose={() => setPicker(null)} title="Tema">
        {(Object.keys(THEME_LABEL) as ThemeMode[]).map((m) => (
          <OptionRow key={m} label={THEME_LABEL[m]} selected={s.theme === m}
            onPress={() => { set({ theme: m }); setPicker(null); }} />
        ))}
      </Sheet>
      <Sheet visible={picker === 'font'} onClose={() => setPicker(null)} title="Yazı tipi">
        {FONTS.map((f) => (
          <OptionRow key={f.id} label={f.name} selected={s.fontId === f.id}
            onPress={() => { set({ fontId: f.id }); setPicker(null); }} />
        ))}
      </Sheet>
      <Sheet visible={picker === 'scale'} onClose={() => setPicker(null)} title="Yazı boyutu">
        {FONT_SCALES.map((f) => (
          <OptionRow key={f.value} label={f.name} selected={s.fontScale === f.value}
            onPress={() => { set({ fontScale: f.value }); setPicker(null); }} />
        ))}
      </Sheet>
      <Sheet visible={picker === 'layout'} onClose={() => setPicker(null)} title="Hafta sayfası düzeni">
        <OptionRow label="Yedi gün" hint="Haftanın tamamı tek sayfada" selected={s.weekLayout !== 'twoDay'}
          onPress={() => { set({ weekLayout: 'week' }); setPicker(null); }} />
        <OptionRow label="İki gün" hint="İki gün büyük, daha çok satır" selected={s.weekLayout === 'twoDay'}
          onPress={() => { set({ weekLayout: 'twoDay' }); setPicker(null); }} />
      </Sheet>
      <Sheet visible={picker === 'firstDay'} onClose={() => setPicker(null)} title="Haftanın ilk günü">
        {FIRST_DAYS.map((f) => (
          <OptionRow key={f.value} label={f.label} selected={s.firstDayOfWeek === f.value}
            onPress={() => { set({ firstDayOfWeek: f.value }); setPicker(null); }} />
        ))}
      </Sheet>
    </Screen>
  );
}

// ---------- Tasarım ----------

export function DesignScreen() {
  const t = useTheme();
  const nav = useNav();
  const { store, update } = useStore();
  return (
    <Screen>
      <TopBar title="Sayfa tasarımı" onBack={nav.pop} />
      <ScrollView
        contentContainerStyle={{
          flexDirection: 'row', flexWrap: 'wrap', padding: t.space[3], gap: t.space[3],
        }}
      >
        {DESIGNS.map((d) => {
          const c = designColors(d.id, t.dark);
          const on = store.settings.designId === d.id;
          return (
            <Pressable
              key={d.id}
              onPress={() => update((s) => ({ ...s, settings: { ...s.settings, designId: d.id } }))}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${d.name} tasarımı`}
              style={{
                width: '47%', borderRadius: t.radius.lg, overflow: 'hidden',
                borderWidth: 2, borderColor: on ? t.c.accent : t.c.border,
              }}
            >
              <View style={{ backgroundColor: c.bg, padding: t.space[3], gap: t.space[2] }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
                  <View
                    style={{
                      width: t.space[5], height: t.space[5], borderRadius: t.radius.pill,
                      backgroundColor: c.accent,
                    }}
                  />
                  <View style={{ flex: 1, height: t.space[2], borderRadius: t.radius.pill, backgroundColor: c.surface }} />
                </View>
                {[0, 1, 2].map((i) => (
                  <View key={i} style={{ height: 1, backgroundColor: c.accent, opacity: 0.3 }} />
                ))}
              </View>
              <View
                style={{
                  flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                  paddingHorizontal: t.space[3], minHeight: t.size.touch, backgroundColor: t.c.raised,
                }}
              >
                <Text style={tx(t, 'base')}>{d.name}</Text>
                {on ? <Icon name="checkmark-circle" color={t.c.accent} /> : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

// ---------- Yedekleme ve dışa aktarma ----------

function stamp(): string {
  return todayISO();
}

async function shareText(name: string, text: string, mimeType: string) {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}

function pdfHtml(store: Store, title: string, dates: ISODate[]): string {
  const days = dates
    .map((d) => {
      const items = itemsForDate(store, d);
      const rows = items.length
        ? items
            .map((i) => {
              const mark = i.isTask ? (i.done ? '☑ ' : '☐ ') : '';
              const meta = [i.reminderAt, i.rule ? '↻' : ''].filter(Boolean).join(' ');
              return `<li>${mark}${escapeHtml(i.text)}${meta ? ` <span class="m">${escapeHtml(meta)}</span>` : ''}</li>`;
            })
            .join('')
        : '<li class="e">&nbsp;</li>';
      return `<section><h2>${escapeHtml(formatLong(d))}</h2><ul>${rows}</ul></section>`;
    })
    .join('');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8">
<style>
  body{font-family:sans-serif;color:#222;margin:24px;font-size:12px}
  h1{font-size:20px;margin:0 0 12px}
  section{break-inside:avoid;margin-bottom:10px}
  h2{font-size:12px;margin:0;padding:4px 0;border-bottom:1.5px solid #222}
  ul{list-style:none;margin:0;padding:0}
  li{padding:4px 0;border-bottom:1px solid #ccc;min-height:14px}
  .m{color:#666;font-size:10px}
</style></head><body><h1>${escapeHtml(title)}</h1>${days}</body></html>`;
}

function a5Html(store: Store, anyDay: ISODate): string {
  const first = store.settings.firstDayOfWeek;
  const sum = weekSummary(store, anyDay, first);
  const wk = weekKey(sum.dates[0]);
  const pr = store.priorities[wk] ?? [];
  const rv = store.reviews[wk];
  const note = store.weekNotes[wk] ?? '';
  const day = (d: ISODate) => {
    const items = itemsForDate(store, d);
    const rows = items.map((i) => `<li>${i.isTask ? (i.done ? '☑ ' : '☐ ') : '• '}<span class="${i.isTask && i.done ? 'x' : ''}">${escapeHtml(i.text)}</span></li>`).join('');
    const empty = Math.max(0, 5 - items.length);
    return `<section><h2>${escapeHtml(formatLong(d))}</h2><ul>${rows}${'<li>&nbsp;</li>'.repeat(empty)}</ul></section>`;
  };
  const habits = store.habits.map((h) => `<tr><td>${escapeHtml(h.name)}</td>${sum.dates.map((d) => `<td class="c">${(store.habitLog[h.id] ?? []).includes(d) ? '■' : '□'}</td>`).join('')}</tr>`).join('');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>
@page{size:A5;margin:10mm}
body{font-family:Georgia,'Gelasio',serif;color:#262738;background:#faf6ec;font-size:10.5px;margin:0}
h1{font-size:18px;color:#2f4b8f;margin:0 0 6px}
.box{border:1px solid #2f4b8f55;border-radius:6px;padding:6px 8px;margin-bottom:8px;background:#2f4b8f0c}
.k{font:700 8px sans-serif;letter-spacing:.8px;color:#2f4b8f}
section{break-inside:avoid;margin-bottom:6px}
h2{font-size:10.5px;margin:0;padding:3px 0;border-bottom:1.2px solid #c2410c;color:#c2410c}
ul{list-style:none;margin:0;padding:0}
li{padding:3px 0;border-bottom:.6px solid #ddd3bf;min-height:12px}
.x{text-decoration:line-through;color:#8a8070}
table{border-collapse:collapse;width:100%}td{border-bottom:.6px solid #ddd3bf;padding:2px}.c{text-align:center}
.page{page-break-before:always}
</style></head><body>
<h1>${escapeHtml(formatShort(sum.dates[0]))} – ${escapeHtml(formatShort(sum.dates[6]))}</h1>
<div class="box"><div class="k">BU HAFTANIN 3 ÖNCELİĞİ</div>${[0, 1, 2].map((i) => `<div>${i + 1}. ${pr[i]?.done ? '☑ ' : ''}${escapeHtml(pr[i]?.text ?? '')}</div>`).join('')}</div>
${sum.dates.map(day).join('')}
<section><h2>Hafta notu</h2><div style="white-space:pre-wrap;min-height:40px">${escapeHtml(note)}</div></section>
<div class="page"></div>
<h1>Haftalık değerlendirme</h1>
<div class="box"><div class="k">TAMAMLANAN</div>${sum.done}/${sum.tasks} görev · öncelikler ${sum.prDone}/${sum.priorities.length || 3}</div>
<section><h2>Bu hafta ne iyi gitti?</h2><div style="white-space:pre-wrap;min-height:60px">${escapeHtml(rv?.good ?? '')}</div></section>
<section><h2>Neyi değiştiririm?</h2><div style="white-space:pre-wrap;min-height:60px">${escapeHtml(rv?.change ?? '')}</div></section>
<section><h2>Alışkanlık ızgarası</h2><table><tr><td></td>${sum.dates.map((d) => `<td class="c">${DAYS_SHORT[dayOfWeek(d)]}</td>`).join('')}</tr>${habits}</table></section>
</body></html>`;
}

export function BackupScreen() {
  const t = useTheme();
  const nav = useNav();
  const { store, replace, update, loadError } = useStore();
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState<null | { mode: 'seal' | 'open'; text: string }>(null);
  const [pass, setPass] = useState('');

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch {
      Alert.alert('İşlem tamamlanamadı', 'Dosya oluşturulurken veya okunurken bir sorun oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const backup = () =>
    run(async () => {
      await shareText(`${BACKUP_FILE_PREFIX}-yedek-${stamp()}.json`, exportBackup(store, Date.now()), 'application/json');
      update((st) => ({ ...st, settings: { ...st.settings, lastBackupAt: Date.now() } }));
    });

  const sealedBackup = (password: string) =>
    run(async () => {
      const box = seal(exportBackup(store, Date.now()), password, Crypto.getRandomBytes(32));
      await shareText(`${BACKUP_FILE_PREFIX}-sifreli-${stamp()}.adyedek`, box, 'application/octet-stream');
      update((st) => ({ ...st, settings: { ...st.settings, lastBackupAt: Date.now() } }));
    });

  const pdfA5 = () =>
    run(async () => {
      const { uri } = await Print.printToFileAsync({ html: a5Html(store, nav.anchor), width: 420, height: 595 });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'A5 defter sayfası' });
    });

  const csv = () => run(() => shareText(`${BACKUP_FILE_PREFIX}-${stamp()}.csv`, toCSV(store), 'text/csv'));

  const pdf = (title: string, dates: ISODate[]) =>
    run(async () => {
      const { uri } = await Print.printToFileAsync({ html: pdfHtml(store, title, dates) });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: title });
    });

  const pdfWeek = () => {
    const dates = weekDates(nav.anchor, store.settings.firstDayOfWeek);
    return pdf(`${weekTitle(dates)} · ${parts(dates[0]).d} – ${parts(dates[6]).d}`, dates);
  };

  const pdfMonth = () => {
    const p = parts(nav.anchor);
    return pdf(`${MONTHS[p.m - 1]} ${p.y}`, addDaysRange(toISO(p.y, p.m, 1), daysInMonth(p.y, p.m)));
  };

  /** Geri yüklenen kayıtların ileri tarihli hatırlatıcılarını yeniden kurar. */
  const rescheduleAll = async (restored: Store) => {
    await cancelAllReminders();
    await forgetRecurringPlans();
    void syncRecurringReminders(restored.recurrences).catch(() => {});
    let lost = 0;
    for (const e of restored.entries) {
      if (!e.reminderAt) continue;
      const res = await scheduleReminder(e.date, e.reminderAt, e.text);
      if (res.ok) {
        update((s) => updateEntry(s, e.id, { notificationId: res.id }, e.updatedAt));
      } else if (res.reason !== 'past') {
        lost++;
        update((s) => updateEntry(s, e.id, { reminderAt: null, notificationId: null }, e.updatedAt));
      }
    }
    return lost;
  };

  const restore = (preset?: string) =>
    run(async () => {
      let text = preset;
      if (text === undefined) {
        const picked = await DocumentPicker.getDocumentAsync({
          type: ['application/json', 'text/plain', '*/*'],
          copyToCacheDirectory: true,
        });
        if (picked.canceled) return;
        text = await new File(picked.assets[0].uri).text();
      }
      if (isSealed(text)) {
        setPass('');
        setPw({ mode: 'open', text });
        return;
      }
      const res = importBackup(text, store);
      if (!res.ok) {
        Alert.alert('Geri yüklenemedi', `${res.error} Mevcut verileriniz değişmedi.`);
        return;
      }
      const n = res.store.entries.length + res.store.recurrences.length + res.store.notes.length;
      Alert.alert(
        'Yedek geri yüklensin mi?',
        `Yedekte ${n} kayıt ve not var. Bu telefondaki mevcut veriler silinip yerine yedektekiler konacak.`,
        [
          { text: 'Vazgeç', style: 'cancel' },
          {
            text: 'Geri yükle', style: 'destructive',
            onPress: () => {
              replace(res.store);
              void rescheduleAll(res.store).then((lost) => {
                Alert.alert(
                  'Yedek geri yüklendi',
                  lost > 0
                    ? `${lost} hatırlatıcı kurulamadı (bildirim izni kapalı olabilir).`
                    : 'Verileriniz yerine kondu.',
                );
              });
            },
          },
        ],
      );
    });

  return (
    <Screen>
      <TopBar title="Yedekleme ve dışa aktarma" onBack={nav.pop} />
      <ScrollView contentContainerStyle={{ padding: t.space[4], gap: t.space[3] }}>
        {loadError ? (
          <Text style={tx(t, 'base', t.c.danger)}>
            Kayıtlı veriler okunamadı. Elinizde bir yedek varsa geri yükleyebilirsiniz.
          </Text>
        ) : null}
        <Text style={tx(t, 'lg')}>Yedek</Text>
        <Text style={[tx(t, 'base'), { fontWeight: '600' }]}>{backupHint(store.settings.lastBackupAt)}</Text>
        <Text style={tx(t, 'base', t.c.muted)}>
          Verileriniz yalnızca bu telefonda durur. Telefon değiştirirken veya uygulamayı silmeden
          önce bir yedek dosyası alıp güvendiğiniz bir yere kaydedin. Şifre kilidi yedeğe dahil değildir.
        </Text>
        <Button label="Yedek dosyası oluştur" icon="download-outline" onPress={backup} disabled={busy} />
        <Button label="Parolalı yedek oluştur" icon="lock-closed-outline" variant="secondary" onPress={() => { setPass(''); setPw({ mode: 'seal', text: '' }); }} disabled={busy} />
        <Text style={tx(t, 'sm', t.c.muted)}>Parolalı yedek, parolayı bilmeyen kimsenin açamayacağı bir dosyadır. Paylaş ekranından Kasa'ya ya da istediğin yere gönderebilirsin. Parolayı unutursan dosya açılamaz.</Text>
        <Button label="Yedekten geri yükle" icon="refresh-outline" variant="secondary" onPress={() => restore()} disabled={busy} />

        <Text style={[tx(t, 'lg'), { marginTop: t.space[4] }]}>Dışa aktar</Text>
        <Text style={tx(t, 'base', t.c.muted)}>
          Yazdırmak veya başka bir programda açmak için. PDF, hafta sayfasında açık olan haftayı ve ayı kullanır.
        </Text>
        <Button label="Açık haftayı PDF yap" icon="document-outline" variant="secondary" onPress={pdfWeek} disabled={busy} />
        <Button label="Açık ayı PDF yap" icon="documents-outline" variant="secondary" onPress={pdfMonth} disabled={busy} />
        <Button label="A5 yazdırılabilir defter (hafta + değerlendirme)" icon="print-outline" variant="secondary" onPress={pdfA5} disabled={busy} />
        <Button label="Tüm kayıtları CSV yap" icon="grid-outline" variant="secondary" onPress={csv} disabled={busy} />
      </ScrollView>
      <Sheet visible={!!pw} onClose={() => setPw(null)} title={pw?.mode === 'seal' ? 'Yedek parolası' : 'Parolalı yedeği aç'}>
        <View style={{ paddingHorizontal: t.space[4], gap: t.space[2], paddingBottom: t.space[3] }}>
          <TextInput value={pass} onChangeText={setPass} secureTextEntry autoFocus placeholder={pw?.mode === 'seal' ? 'En az 6 karakter' : 'Parola'}
            placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t)]} />
          <Button label={pw?.mode === 'seal' ? 'Şifrele ve paylaş' : 'Aç'} disabled={pw?.mode === 'seal' ? pass.length < 6 : !pass}
            onPress={() => {
              const cur = pw; setPw(null);
              if (!cur) return;
              if (cur.mode === 'seal') { void sealedBackup(pass); return; }
              setTimeout(() => {
                const plain = unseal(cur.text, pass);
                if (plain === null) { Alert.alert('Açılamadı', 'Parola yanlış ya da dosya bozulmuş.'); return; }
                void restore(plain);
              }, 30);
            }} />
        </View>
      </Sheet>
    </Screen>
  );
}

// ---------- Şifre ----------

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
const PIN_LENGTH = 4;

function PinPad({
  title, hint, error, value, onChange, footer,
}: {
  title: string; hint?: string; error?: string | null; value: string;
  onChange: (v: string) => void; footer?: React.ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: t.space[4], padding: t.space[5] }}>
      <Icon name="lock-closed" size={t.space[6]} color={t.c.accent} />
      <Text accessibilityRole="header" style={[tx(t, 'xl'), { textAlign: 'center' }]}>{title}</Text>
      <Text
        accessibilityLiveRegion="polite"
        style={[tx(t, 'base', error ? t.c.danger : t.c.muted), { textAlign: 'center', minHeight: t.space[6] }]}
      >
        {error ?? hint ?? ''}
      </Text>
      <View
        style={{ flexDirection: 'row', gap: t.space[4] }}
        accessibilityLabel={`${value.length} / ${PIN_LENGTH} hane girildi`}
      >
        {Array.from({ length: PIN_LENGTH }).map((_, i) => (
          <View
            key={i}
            style={{
              width: t.space[4], height: t.space[4], borderRadius: t.radius.pill,
              borderWidth: 2, borderColor: error ? t.c.danger : t.c.accent,
              backgroundColor: i < value.length ? (error ? t.c.danger : t.c.accent) : 'transparent',
            }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: t.space[7] * 5, justifyContent: 'center' }}>
        {KEYS.map((k, i) => (
          <Pressable
            key={i}
            disabled={k === ''}
            onPress={() => {
              if (k === 'del') onChange(value.slice(0, -1));
              else if (value.length < PIN_LENGTH) onChange(value + k);
            }}
            accessibilityRole={k === '' ? undefined : 'button'}
            accessibilityLabel={k === 'del' ? 'Sil' : k || undefined}
            style={({ pressed }) => ({
              width: '33.33%', height: t.space[7] + t.space[3],
              alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1,
            })}
          >
            {k === 'del' ? (
              <Icon name="backspace-outline" color={t.c.text} size={t.space[5] + t.space[1]} />
            ) : (
              <Text style={tx(t, 'xl')}>{k}</Text>
            )}
          </Pressable>
        ))}
      </View>
      {footer}
    </View>
  );
}

/** Yeni şifre belirleme: gir, tekrar gir. */
export function PinSetScreen() {
  const nav = useNav();
  const { update } = useStore();
  const [first, setFirst] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onChange = (v: string) => {
    setError(null);
    setValue(v);
    if (v.length < PIN_LENGTH) return;
    if (first === null) {
      setFirst(v);
      setValue('');
      return;
    }
    if (v !== first) {
      Vibration.vibrate(80);
      setError('Şifreler uyuşmadı. Baştan girin.');
      setFirst(null);
      setValue('');
      return;
    }
    const salt = Crypto.randomUUID();
    void hashPin(v, salt).then((hash) => {
      update((s) => ({ ...s, settings: { ...s.settings, pinHash: hash, pinSalt: salt } }));
      nav.pop();
    });
  };

  return (
    <Screen>
      <TopBar title="Şifre belirle" onBack={nav.pop} />
      <PinPad
        title={first === null ? 'Yeni şifrenizi girin' : 'Şifreyi tekrar girin'}
        hint="Şifreyi unutursanız kurtarma yolu yoktur; önce bir yedek almanız iyi olur."
        error={error}
        value={value}
        onChange={onChange}
      />
    </Screen>
  );
}

/** Açılışta ve uygulamaya dönüşte gösterilen kilit. */
export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { store } = useStore();
  const { pinHash, pinSalt, biometric } = store.settings;
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const tryBiometric = async () => {
    try {
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: `${APP_NAME} kilidini aç`,
        cancelLabel: 'Şifre gir',
        disableDeviceFallback: true,
      });
      if (res.success) onUnlock();
    } catch {
      // Şifreyle devam edilir.
    }
  };

  useEffect(() => {
    if (biometric) void tryBiometric();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onChange = (v: string) => {
    setError(null);
    setValue(v);
    if (v.length < PIN_LENGTH) return;
    void hashPin(v, pinSalt ?? '').then((hash) => {
      if (hash === pinHash) {
        onUnlock();
      } else {
        Vibration.vibrate(80);
        setError('Şifre yanlış. Tekrar deneyin.');
        setValue('');
      }
    });
  };

  return (
    <Screen>
      <PinPad
        title={APP_NAME}
        hint="Şifrenizi girin"
        error={error}
        value={value}
        onChange={onChange}
        footer={
          biometric ? (
            <Button label="Parmak izi veya yüz ile aç" icon="finger-print" variant="secondary" onPress={() => void tryBiometric()} />
          ) : null
        }
      />
    </Screen>
  );
}


// ---------- Güncelleme: Kasa'ya devret ----------
// Açık Defter bilerek internet izni taşımaz; sürüm denetimi ve kurulumu Kasa yapar.
async function openKasa() {
  try {
    await Linking.sendIntent('com.kasa.merkez.OPEN', [{ key: 'pkg', value: 'com.acikdefter.app' }]);
  } catch {
    Alert.alert(
      'Kasa yüklü değil',
      'Açık Defter gizlilik için internete bağlanmaz. Güncellemeleri denetlemek ve kurmak için Kasa uygulamasını yükle; Kasa tüm uygulamalarını tek yerden günceller.',
    );
  }
}
