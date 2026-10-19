import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BarChart } from '@/components/BarChart';
import { Card, EmptyState, FormScreen, IconCircle, SectionTitle, Stat } from '@/components/ui';
import { VehicleSwitcher } from '@/components/VehicleSwitcher';
import { analyze, type Insight } from '@/lib/analytics';
import { MONTHS_SHORT } from '@/lib/date';
import { formatMoney, formatNumber } from '@/lib/format';
import { FUEL_UNIT } from '@/lib/knowledge';
import { useStore } from '@/lib/store';
import { colors, space } from '@/theme';

const TONE: Record<Insight['level'], { fg: string; bg: string }> = {
  kritik: { fg: colors.danger, bg: colors.dangerSoft },
  uyari: { fg: colors.warning, bg: colors.warningSoft },
  bilgi: { fg: colors.info, bg: colors.infoSoft },
  iyi: { fg: colors.accent, bg: colors.accentSoft },
};

export default function AnalysisScreen() {
  const { data, activeVehicle: vehicle } = useStore();
  const summary = useMemo(() => (vehicle ? analyze(data, vehicle) : undefined), [data, vehicle]);

  if (!vehicle || !summary) {
    return (
      <FormScreen>
        <EmptyState icon="car-sport" title="Önce aracını ekle" body="Analiz için araç ve kayıtların gerekli." action="Araç ekle" onAction={() => router.replace('/arac/ekle')} />
      </FormScreen>
    );
  }

  const unit = FUEL_UNIT[vehicle.fuelType];
  return (
    <FormScreen>
      <VehicleSwitcher />

      <Card style={{ gap: space.lg }}>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Stat label="Aylık ortalama" value={formatMoney(summary.monthlyAvg)} sub="yakıt + bakım" />
          <Stat label="Km başı maliyet" value={summary.costPerKm ? `${formatNumber(summary.costPerKm, 2)} ₺` : '—'} sub="son 12 ay" />
        </View>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Stat label="Ort. tüketim" value={summary.avgPer100 ? `${formatNumber(summary.avgPer100, 1)} ${unit}` : '—'} sub="100 km’de" />
          <Stat label="Gelecek ay yakıt" value={summary.forecastNextMonth ? formatMoney(summary.forecastNextMonth) : '—'} sub="tahmini" />
        </View>
      </Card>

      <SectionTitle>Son 6 ay harcama</SectionTitle>
      <Card>
        <BarChart
          data={summary.months.map((m) => ({ label: MONTHS_SHORT[Number(m.key.slice(5, 7)) - 1], values: [m.fuel, m.maintenance] }))}
          series={[
            { label: 'Yakıt', color: colors.warning },
            { label: 'Bakım / onarım', color: colors.primary },
          ]}
        />
        <View style={st.totals}>
          <Text style={st.muted}>Son 12 ay yakıt: <Text style={st.strong}>{formatMoney(summary.totalFuel12m)}</Text></Text>
          <Text style={st.muted}>Bakım: <Text style={st.strong}>{formatMoney(summary.totalMaintenance12m)}</Text></Text>
        </View>
      </Card>

      {summary.segments.length > 1 ? (
        <>
          <SectionTitle>Tüketim geçmişi ({unit}/100 km)</SectionTitle>
          <Card>
            <BarChart
              data={summary.segments.slice(-6).map((x) => ({ label: `${x.date.slice(8, 10)}.${x.date.slice(5, 7)}`, values: [x.per100] }))}
              series={[{ label: 'Tüketim', color: colors.accent }]}
              height={90}
              format={(n) => formatNumber(n, 1)}
            />
          </Card>
        </>
      ) : null}

      <SectionTitle>Öneriler</SectionTitle>
      {summary.insights.map((i, idx) => (
        <Card key={idx} style={{ flexDirection: 'row', gap: space.md }}>
          <IconCircle name={i.icon} color={TONE[i.level].fg} bg={TONE[i.level].bg} size={38} />
          <View style={{ flex: 1 }}>
            <Text style={st.title}>{i.title}</Text>
            <Text style={st.muted}>{i.body}</Text>
          </View>
        </Card>
      ))}

    </FormScreen>
  );
}

const st = StyleSheet.create({
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  muted: { fontSize: 13, color: colors.textMuted, lineHeight: 19, marginTop: 2 },
  strong: { fontWeight: '700', color: colors.text },
  totals: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.md, flexWrap: 'wrap', gap: space.sm },
});
