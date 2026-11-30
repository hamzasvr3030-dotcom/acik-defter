// Ana ekran widget'ı: bugünün kayıtları. Dokununca uygulama açılır.
// Widget ayrı bir arka plan görevinde çizilir; uygulamanın React ağacı yoktur,
// bu yüzden renkler doğrudan belirteç dosyasından okunur.

import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import tokens from '../../replica/design/tokens.json';
import { APP_NAME } from '../brand';
import { DAYS, ISODate, MONTHS, dayOfWeek, parts } from '../lib/dates';
import { Item } from '../lib/model';

type Hex = `#${string}`;

export interface WidgetData {
  date: ISODate;
  items: Item[];
  designId: string;
  dark: boolean;
  locked: boolean;
}

function colors(designId: string, dark: boolean) {
  const designs = tokens.color.design as Record<string, Record<string, string>>;
  const d = designs[designId] ?? designs.kum;
  const L = tokens.color.light;
  const D = tokens.color.dark;
  return dark
    ? { bg: D.surface, text: D.text, muted: D['text-muted'], accent: d['accent-dark'], success: D.success, border: D.border }
    : { bg: d.bg, text: L.text, muted: L['text-muted'], accent: d.accent, success: L.success, border: d.border };
}

export function TodayWidget({ data, maxRows = 6, tomorrow = false }: { data: WidgetData; maxRows?: number; tomorrow?: boolean }) {
  const c = colors(data.designId, data.dark);
  const p = parts(data.date);
  const shown = data.locked ? [] : data.items.slice(0, maxRows);
  const more = data.locked ? 0 : data.items.length - shown.length;
  const tasks = data.items.filter((i) => i.isTask);
  const done = tasks.filter((i) => i.done).length;

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent', width: 'match_parent', flexDirection: 'column',
        backgroundColor: c.bg as Hex, borderRadius: 20, padding: 14,
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
        <TextWidget text={String(p.d)} style={{ fontSize: 28, fontWeight: '700', color: c.accent as Hex }} />
        <FlexWidget style={{ flexDirection: 'column', marginLeft: 10, flex: 1 }}>
          <TextWidget
            text={(tomorrow ? 'YARIN · ' : '') + DAYS[dayOfWeek(data.date)].toLocaleUpperCase('tr')}
            style={{ fontSize: 12, fontWeight: '700', color: c.accent as Hex, letterSpacing: 0.06 }}
          />
          <TextWidget text={`${MONTHS[p.m - 1]} ${p.y}`} style={{ fontSize: 12, color: c.muted as Hex }} />
        </FlexWidget>
        {tasks.length > 0 && !data.locked ? (
          <TextWidget text={`${done}/${tasks.length}`} style={{ fontSize: 13, fontWeight: '600', color: c.muted as Hex }} />
        ) : null}
      </FlexWidget>

      <FlexWidget style={{ height: 1, width: 'match_parent', backgroundColor: c.border as Hex, marginVertical: 8 }} />

      {data.locked ? (
        <TextWidget text={`${APP_NAME} kilitli. Görmek için dokunun.`} style={{ fontSize: 14, color: c.muted as Hex }} />
      ) : shown.length === 0 ? (
        <TextWidget text={tomorrow ? 'Yarın için kayıt yok — boş bir gün.' : 'Bugün için kayıt yok. Eklemek için dokunun.'} style={{ fontSize: 14, color: c.muted as Hex }} />
      ) : (
        <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
          {shown.map((i) => {
            const isDone = i.isTask && i.done;
            const mark = i.isTask ? (isDone ? '✓ ' : '○ ') : '• ';
            return (
              <TextWidget
                key={i.key}
                text={mark + i.text}
                maxLines={1}
                truncate="END"
                style={{
                  fontSize: 14, marginBottom: 4,
                  color: (isDone ? c.muted : c.text) as Hex,
                }}
              />
            );
          })}
          {more > 0 ? (
            <TextWidget text={`+${more} daha`} style={{ fontSize: 13, color: c.accent as Hex }} />
          ) : null}
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
