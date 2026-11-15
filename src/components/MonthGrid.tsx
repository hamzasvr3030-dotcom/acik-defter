import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  DAYS_SHORT, ISODate, MONTHS, addMonths, formatLong, monthGrid, parts, todayISO,
} from '../lib/dates';
import { datesWithItems } from '../lib/model';
import { useStore } from '../store';
import { tx, useTheme } from '../theme';
import { IconButton } from '../ui';

export function MonthGrid({
  year, month, onChangeMonth, selected, onPick, cellHeight,
}: {
  year: number; month: number;
  onChangeMonth: (y: number, m: number) => void;
  selected?: ISODate | null;
  onPick: (d: ISODate) => void;
  cellHeight?: number;
}) {
  const t = useTheme();
  const { store } = useStore();
  const first = store.settings.firstDayOfWeek;
  const grid = useMemo(() => monthGrid(year, month, first), [year, month, first]);
  const marked = useMemo(() => datesWithItems(store, grid), [store, grid]);
  const today = todayISO();
  const h = cellHeight ?? t.size.touch;

  const step = (n: number) => {
    const next = addMonths(year, month, n);
    onChangeMonth(next.y, next.m);
  };

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: t.space[1] }}>
        <IconButton name="chevron-back" label="Önceki ay" onPress={() => step(-1)} color={t.c.text} />
        <Text accessibilityRole="header" style={[tx(t, 'lg'), { flex: 1, textAlign: 'center' }]}>
          {MONTHS[month - 1]} {year}
        </Text>
        <IconButton name="chevron-forward" label="Sonraki ay" onPress={() => step(1)} color={t.c.text} />
      </View>
      <View style={{ flexDirection: 'row', paddingHorizontal: t.space[2] }}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <Text
            key={i}
            style={[tx(t, 'xs', t.c.muted), { flex: 1, textAlign: 'center', paddingVertical: t.space[1] }]}
          >
            {DAYS_SHORT[(first + i) % 7]}
          </Text>
        ))}
      </View>
      {[0, 1, 2, 3, 4, 5].map((row) => (
        <View key={row} style={{ flexDirection: 'row', paddingHorizontal: t.space[2] }}>
          {grid.slice(row * 7, row * 7 + 7).map((d) => {
            const p = parts(d);
            const inMonth = p.m === month;
            const isToday = d === today;
            const isSel = d === selected;
            return (
              <Pressable
                key={d}
                onPress={() => onPick(d)}
                accessibilityRole="button"
                accessibilityLabel={
                  formatLong(d) + (isToday ? ', bugün' : '') + (marked.has(d) ? ', kayıt var' : '')
                }
                accessibilityState={{ selected: isSel }}
                style={({ pressed }) => ({
                  flex: 1, height: h, alignItems: 'center', justifyContent: 'center',
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <View
                  style={{
                    width: t.space[6] + t.space[1], height: t.space[6] + t.space[1],
                    borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: isSel ? t.c.accent : 'transparent',
                    borderWidth: isToday && !isSel ? 2 : 0, borderColor: t.c.accent,
                  }}
                >
                  <Text
                    style={[
                      tx(t, 'base', isSel ? t.c.onAccent : inMonth ? t.c.text : t.c.muted),
                      { fontWeight: isToday ? '700' : '400', opacity: inMonth || isSel ? 1 : 0.6 },
                    ]}
                  >
                    {p.d}
                  </Text>
                </View>
                <View
                  style={{
                    width: t.space[1], height: t.space[1], borderRadius: t.radius.pill,
                    marginTop: 2,
                    backgroundColor: marked.has(d) ? t.c.accent : 'transparent',
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
