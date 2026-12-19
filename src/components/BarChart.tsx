import { StyleSheet, Text, View } from 'react-native';

import { formatNumber } from '@/lib/format';
import { colors, space } from '@/theme';

export type BarDatum = { label: string; values: number[] };

/** Basit yığılmış çubuk grafik (ek kütüphane gerektirmez). */
export function BarChart({
  data,
  series,
  height = 120,
  format = shortMoney,
}: {
  data: BarDatum[];
  series: { label: string; color: string }[];
  height?: number;
  format?: (n: number) => string;
}) {
  const totals = data.map((d) => d.values.reduce((a, b) => a + b, 0));
  const max = Math.max(1, ...totals);
  return (
    <View>
      <View style={[s.bars, { height: height + 18 }]}>
        {data.map((d, i) => (
          <View key={i} style={s.col}>
            <Text style={s.value} numberOfLines={1}>
              {totals[i] > 0 ? format(totals[i]) : ''}
            </Text>
            <View style={[s.stack, { height }]}>
              {d.values.map((v, j) => (
                <View
                  key={j}
                  style={{
                    height: (v / max) * height,
                    backgroundColor: series[j].color,
                    borderTopLeftRadius: j === lastNonZero(d.values) ? 6 : 0,
                    borderTopRightRadius: j === lastNonZero(d.values) ? 6 : 0,
                  }}
                />
              ))}
            </View>
          </View>
        ))}
      </View>
      <View style={s.labels}>
        {data.map((d, i) => (
          <Text key={i} style={s.label} numberOfLines={1}>
            {d.label}
          </Text>
        ))}
      </View>
      {series.length > 1 ? (
        <View style={s.legend}>
          {series.map((x) => (
            <View key={x.label} style={s.legendItem}>
              <View style={[s.swatch, { backgroundColor: x.color }]} />
              <Text style={s.legendText}>{x.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function lastNonZero(values: number[]): number {
  for (let i = values.length - 1; i >= 0; i--) if (values[i] > 0) return i;
  return -1;
}

function shortMoney(n: number): string {
  if (n >= 1000) return `${formatNumber(n / 1000, n >= 10000 ? 0 : 1)} bin`;
  return formatNumber(n);
}

const s = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  col: { flex: 1, alignItems: 'stretch', justifyContent: 'flex-end' },
  // column-reverse: ilk seri en altta; bu yönde 'flex-start' alt kenar demektir (çubuklar alttan yükselir)
  stack: { justifyContent: 'flex-start', flexDirection: 'column-reverse', backgroundColor: colors.bg, borderRadius: 6, overflow: 'hidden' },
  value: { fontSize: 10, color: colors.textMuted, textAlign: 'center', marginBottom: 4 },
  labels: { flexDirection: 'row', gap: space.sm, marginTop: 6 },
  label: { flex: 1, fontSize: 11, color: colors.textMuted, textAlign: 'center', fontWeight: '600' },
  legend: { flexDirection: 'row', gap: space.lg, marginTop: space.md, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  legendText: { fontSize: 12, color: colors.textMuted },
});
