import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Chips } from '@/components/ui';
import { monthKey, monthLabel, todayISO } from '@/lib/date';
import { formatMoney } from '@/lib/format';
import { colors, space } from '@/theme';

export type MonthSpendRow = { key: string; values: number[] };

type Tab = 'buAy' | 'onceki';

const TABS: { value: Tab; label: string }[] = [
  { value: 'buAy', label: 'Bu ay' },
  { value: 'onceki', label: 'Önceki aylar' },
];

/** Aylık harcama: bu ay ve önceki aylar ayrı sekmededir, yalnızca harcama olan aylar görünür. */
export function MonthlySpend({ months, series }: { months: MonthSpendRow[]; series: { label: string; color: string }[] }) {
  const [tab, setTab] = useState<Tab>('buAy');
  const current = monthKey(todayISO());
  const rows = months
    .filter((m) => (m.key === current) === (tab === 'buAy'))
    .map((m) => ({ ...m, total: m.values.reduce((a, b) => a + b, 0) }))
    .filter((m) => m.total > 0)
    .reverse();
  const max = Math.max(1, ...rows.map((m) => m.total));
  const used = series.filter((_, j) => rows.some((m) => m.values[j] > 0));
  return (
    <View style={{ gap: space.md }}>
      <Chips options={TABS} value={tab} onChange={setTab} />
      {rows.length === 0 ? <Text style={s.caption}>{tab === 'buAy' ? 'Bu ay harcama yok.' : 'Önceki aylarda harcama yok.'}</Text> : null}
      {rows.map((m) => (
        <View key={m.key}>
          <View style={s.rowHead}>
            <Text style={s.month}>{monthLabel(m.key)}</Text>
            <Text style={s.amount}>{formatMoney(m.total)}</Text>
          </View>
          <View style={[s.bar, { width: `${(m.total / max) * 100}%` }]}>
            {m.values.map((v, j) => (v > 0 ? <View key={j} style={{ flex: v, backgroundColor: series[j].color }} /> : null))}
          </View>
        </View>
      ))}
      {series.length > 1 && used.length > 0 ? (
        <View style={s.legend}>
          {used.map((x) => (
            <View key={x.label} style={s.legendItem}>
              <View style={[s.swatch, { backgroundColor: x.color }]} />
              <Text style={s.caption}>{x.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  caption: { fontSize: 12, color: colors.textMuted },
  rowHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  month: { fontSize: 14, color: colors.text },
  amount: { fontSize: 14, fontWeight: '700', color: colors.text },
  bar: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden' },
  legend: { flexDirection: 'row', gap: space.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
});
