// Ana ekran widget'ı (4×4): haftanın açık sayfası. Dokununca uygulama açılır.

import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import tokens from '../../replica/design/tokens.json';
import { APP_NAME } from '../brand';
import { DAYS_SHORT, ISODate, dayOfWeek, parts } from '../lib/dates';
import { Item, Priority } from '../lib/model';

type Hex = `#${string}`;

export interface WeekData {
  days: { date: ISODate; items: Item[] }[];
  today: ISODate;
  priorities: Priority[];
  designId: string;
  dark: boolean;
  locked: boolean;
}

function colors(designId: string, dark: boolean) {
  const designs = tokens.color.design as Record<string, Record<string, string>>;
  const d = designs[designId] ?? designs.defter;
  const L = tokens.color.light;
  const D = tokens.color.dark;
  return dark
    ? { bg: D.surface, text: D.text, muted: D['text-muted'], accent: d['accent-dark'], border: D.border, terra: tokens.color.terra.dark }
    : { bg: d.bg, text: designId === 'defter' ? tokens.color.ink : L.text, muted: L['text-muted'], accent: d.accent, border: d.border, terra: tokens.color.terra.light };
}

function Day({ day, c, today, rows, w }: { day: { date: ISODate; items: Item[] }; c: ReturnType<typeof colors>; today: ISODate; rows: number; w: number }) {
  const isToday = day.date === today;
  return (
    <FlexWidget style={{ width: w, height: 'match_parent', flexDirection: 'column', padding: 4, backgroundColor: (isToday ? c.terra + '1f' : '#00000000') as Hex, borderRadius: 6 }}>
      <TextWidget text={`${DAYS_SHORT[dayOfWeek(day.date)].toLocaleUpperCase('tr')} ${parts(day.date).d}`}
        style={{ fontSize: 11, fontWeight: '700', color: (isToday ? c.terra : c.accent) as Hex }} />
      {day.items.slice(0, rows).map((i) => (
        <TextWidget key={i.key} text={(i.isTask ? (i.done ? '✓ ' : '○ ') : '') + i.text} maxLines={1} truncate="END"
          style={{ fontSize: 11, color: (i.isTask && i.done ? c.muted : c.text) as Hex }} />
      ))}
      {day.items.length > rows ? <TextWidget text={`+${day.items.length - rows}`} style={{ fontSize: 10, color: c.accent as Hex }} /> : null}
    </FlexWidget>
  );
}

export function WeekWidget({ data, height = 400, width = 300 }: { data: WeekData; height?: number; width?: number }) {
  const c = colors(data.designId, data.dark);
  const colW = Math.floor((width - 20) / 2);
  const rows = Math.max(1, Math.min(5, Math.floor((height - 120) / 4 / 16)));
  const pr = data.priorities.filter((p) => p.text.trim());
  const pairs: { date: ISODate; items: Item[] }[][] = [];
  for (let i = 0; i < data.days.length; i += 2) pairs.push(data.days.slice(i, i + 2));
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'column', backgroundColor: c.bg as Hex, borderRadius: 20, padding: 10 }}>
      {data.locked ? (
        <TextWidget text={`${APP_NAME} kilitli. Görmek için dokunun.`} style={{ fontSize: 14, color: c.muted as Hex }} />
      ) : (
        <FlexWidget style={{ flexDirection: 'column', width: 'match_parent', height: 'match_parent' }}>
          {pr.length ? (
            <TextWidget text={'★ ' + pr.map((p, i) => `${i + 1}. ${p.text}`).join('  ')} maxLines={1} truncate="END"
              style={{ fontSize: 11, color: c.accent as Hex, marginBottom: 4 }} />
          ) : null}
          {pairs.map((p, k) => (
            <FlexWidget key={k} style={{ flex: 1, flexDirection: 'row', width: 'match_parent', borderTopWidth: k ? 1 : 0, borderColor: c.border as Hex }}>
              {p.map((d) => <Day key={d.date} day={d} c={c} today={data.today} rows={rows} w={colW} />)}
            </FlexWidget>
          ))}
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
