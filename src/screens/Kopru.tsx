// Köprü · Claude ayar ekranı: aç/kapat, sunucu adresi, API token'ı, şimdi eşitle.

import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { DEFAULT_URL, forget, setConfig, setEnabled, syncNow, useKopruState } from '../kopruSync';
import { useNav } from '../nav';
import { tx, useTheme } from '../theme';
import { Button, Screen, TopBar } from '../ui';
import { inputStyle } from './Defter2';

export function KopruScreen() {
  const t = useTheme();
  const nav = useNav();
  const k = useKopruState();
  const [edit, setEdit] = useState(!k.hasToken);
  const [url, setUrl] = useState(k.url || DEFAULT_URL);
  const [token, setToken] = useState('');

  return (
    <Screen>
      <TopBar title="Köprü · Claude" onBack={nav.pop} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: t.space[4], gap: t.space[3], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.c.surface }}>
          <View style={{ flex: 1 }}>
            <Text style={[tx(t, 'base'), { fontWeight: '600' }]}>Bulut eşitleme</Text>
            <Text style={tx(t, 'sm', t.c.muted)}>Claude'la konuşurken eklenen planlar ve teslimler burada görünür; buradakiler Claude'a gider.</Text>
          </View>
          <Switch value={k.enabled} disabled={!k.hasToken} onValueChange={(v) => void setEnabled(v)} />
        </View>
        <Text style={tx(t, 'sm', t.c.muted)}>
          Giden: tek seferlik gün kayıtları (metin, tarih, görev/yapıldı, kategori) ve teslimler. Gitmeyen: tekrar eden ders/çalışma blokları, Rota'dan ve telefon takviminden alınan kayıtlar, notlar, alışkanlıklar, çizimler, not ortalaması.
          Claude'un eklediği saatli kayda o saatte hatırlatma kurulur. İnternet yoksa uygulama eskisi gibi çevrimdışı çalışır; çakışmada son düzenlenen kazanır.
        </Text>
        {edit ? (
          <View style={{ gap: t.space[2] }}>
            <Text style={tx(t, 'xs', t.c.muted)}>SUNUCU ADRESİ</Text>
            <TextInput value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" style={[tx(t, 'base'), inputStyle(t)]} />
            <Text style={tx(t, 'xs', t.c.muted)}>API TOKEN</Text>
            <View style={{ flexDirection: 'row', gap: t.space[2], alignItems: 'center' }}>
              <TextInput value={token} onChangeText={setToken} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="Yapıştır" placeholderTextColor={t.c.muted} style={[tx(t, 'base'), inputStyle(t), { flex: 1 }]} />
              <Pressable onPress={() => void Clipboard.getStringAsync().then((v) => setToken(v.trim()))} style={{ padding: 10 }}>
                <Text style={tx(t, 'sm', t.c.accent)}>Panodan</Text>
              </Pressable>
            </View>
            <Button label="Kaydet ve aç" icon="checkmark" disabled={!token.trim() && !(k.hasToken && url !== k.url)}
              onPress={() => { void setConfig(url, token, true); setToken(''); setEdit(false); }} />
            {k.hasToken ? <Button label="Vazgeç" variant="secondary" onPress={() => { setEdit(false); setUrl(k.url); setToken(''); }} /> : null}
          </View>
        ) : (
          <View style={{ gap: t.space[2] }}>
            <Button label={k.busy ? 'Eşitleniyor…' : 'Şimdi eşitle'} icon="sync" disabled={!k.enabled || k.busy} onPress={() => void syncNow()} />
            <Button label="Ayarlar (adres / token)" variant="secondary" onPress={() => setEdit(true)} />
            <Button label="Bağlantıyı kaldır" variant="danger" onPress={() => { void forget(); setEdit(true); }} />
          </View>
        )}
        {k.status ? <Text style={tx(t, 'sm', t.c.muted)}>{k.status}</Text> : null}
      </ScrollView>
    </Screen>
  );
}
