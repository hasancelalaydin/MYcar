import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BarChart } from '@/components/BarChart';
import { MonthlySpend } from '@/components/MonthlySpend';
import { Card, EmptyState, FormScreen, Icon, IconCircle, SectionTitle, Stat } from '@/components/ui';
import { VehicleSwitcher } from '@/components/VehicleSwitcher';
import { predictedText } from '@/lib/ai/usage';
import { analyze, kmLeftText, maintenanceDue, monthlySpend, type Insight } from '@/lib/analytics';
import { formatMoney, formatNumber } from '@/lib/format';
import { energyWords, FUEL_UNIT } from '@/lib/knowledge';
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
  const predicted = useMemo(
    () => (vehicle && summary ? maintenanceDue(data, vehicle, summary.usage).filter((d) => d.predictedDate) : []),
    [data, vehicle, summary],
  );

  if (!vehicle || !summary) {
    return (
      <FormScreen>
        <EmptyState icon="car-sport" title="Önce aracını ekle" body="Analiz için araç ve kayıtların gerekli." action="Araç ekle" onAction={() => router.replace('/arac/ekle')} />
      </FormScreen>
    );
  }

  const unit = FUEL_UNIT[vehicle.fuelType];
  const words = energyWords(vehicle.fuelType);
  const usage = summary.usage;
  return (
    <FormScreen>
      <VehicleSwitcher />

      <Card style={st.aiCard} onPress={() => router.push('/asistan')}>
        <IconCircle name="sparkles" color={colors.white} bg="#7C3AED" size={40} />
        <View style={{ flex: 1 }}>
          <Text style={st.title}>Arıza asistanına sor</Text>
          <Text style={st.muted}>Belirtiyi yaz, yapay zekâ olası nedeni tahmin etsin.</Text>
        </View>
        <Icon name="chevron-forward" size={18} color={colors.textFaint} />
      </Card>

      <Card style={{ gap: space.lg }}>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Stat label="Aylık ortalama" value={formatMoney(summary.monthlyAvg)} sub={`${words.lower} + bakım`} />
          <Stat label="Km başı maliyet" value={summary.costPerKm ? `${formatNumber(summary.costPerKm, 2)} ₺` : '—'} sub={`yalnızca ${words.lower}`} />
        </View>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Stat label="Ort. tüketim" value={summary.avgPer100 ? `${formatNumber(summary.avgPer100, 1)} ${unit}` : '—'} sub="100 km’de" />
          <Stat label="Yıllık masraf" value={formatMoney(summary.totalFuel12m + summary.totalMaintenance12m)} sub="son 12 ay" />
        </View>
      </Card>

      <SectionTitle>Yapay zekâ tahminleri</SectionTitle>
      <Card style={{ gap: space.md }}>
        <View style={st.aiRow}>
          <IconCircle name="speedometer" color="#7C3AED" bg="#F3E8FF" size={36} />
          <View style={{ flex: 1 }}>
            <Text style={st.title}>Kullanım alışkanlığın</Text>
            {usage ? (
              <>
                <Text style={st.body}>
                  Günde ≈ {formatNumber(usage.kmPerDay, 0)} km · ayda ≈ {formatNumber(usage.kmPerDay * 30, 0)} km
                </Text>
                <Text style={st.small}>
                  {usage.points} kayıttan öğrenildi · model uyumu %{Math.round(usage.r2 * 100)}
                  {usage.reliable ? '' : ' · daha fazla kayıtla kesinleşir'}
                </Text>
              </>
            ) : (
              <Text style={st.muted}>Öğrenmek için en az bir hafta arayla iki kayıt ({words.lower} veya bakım) gerekli.</Text>
            )}
          </View>
        </View>
        <View style={st.aiRow}>
          <IconCircle name="wallet" color="#7C3AED" bg="#F3E8FF" size={36} />
          <View style={{ flex: 1 }}>
            <Text style={st.title}>Gelecek ay {words.lower}</Text>
            {summary.forecastNextMonth ? (
              <>
                <Text style={st.body}>≈ {formatMoney(summary.forecastNextMonth)}</Text>
                <Text style={st.small}>
                  {summary.forecastMethod === 'model'
                    ? 'Kullanım modeli × ortalama tüketim × güncel fiyat'
                    : 'Tamamlanan son ayların ağırlıklı ortalaması'}
                </Text>
              </>
            ) : (
              <Text style={st.muted}>Tahmin için birkaç {words.lower} kaydı daha gerekli.</Text>
            )}
          </View>
        </View>
        {predicted.length ? (
          <View style={st.aiRow}>
            <IconCircle name="construct" color="#7C3AED" bg="#F3E8FF" size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={st.title}>Tahmini bakım tarihleri</Text>
              {predicted.map((d) => (
                <Text key={d.category} style={st.body}>
                  {d.title}: <Text style={st.strong}>{predictedText(d.predictedDate!)}</Text>
                  {d.kmLeft !== undefined ? <Text style={st.small}> · {kmLeftText(d.kmLeft)}</Text> : null}
                </Text>
              ))}
            </View>
          </View>
        ) : null}
        {summary.outliers.length ? (
          <View style={st.aiRow}>
            <IconCircle name="pulse" color="#7C3AED" bg="#F3E8FF" size={36} />
            <View style={{ flex: 1 }}>
              <Text style={st.title}>Anomali tespiti</Text>
              <Text style={st.muted}>
                {summary.outliers.length} {words.lower} kaydında olağan dışı tüketim bulundu; bu kayıtlar ortalamaya katılmadı.
              </Text>
            </View>
          </View>
        ) : null}
      </Card>

      <SectionTitle>Aylık harcama</SectionTitle>
      <Card>
        <MonthlySpend
          months={monthlySpend(data, vehicle.id, 12).map((m) => ({ key: m.key, values: [m.fuel, m.maintenance] }))}
          series={[
            { label: words.noun, color: colors.warning },
            { label: 'Bakım / onarım', color: colors.primary },
          ]}
        />
        <View style={st.totals}>
          <Text style={st.muted}>Son 12 ay {words.lower}: <Text style={st.strong}>{formatMoney(summary.totalFuel12m)}</Text></Text>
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
  body: { fontSize: 14, color: colors.text, lineHeight: 20, marginTop: 2 },
  small: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  aiRow: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  aiCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: '#F5F3FF', borderWidth: 1, borderColor: '#DDD6FE' },
  muted: { fontSize: 13, color: colors.textMuted, lineHeight: 19, marginTop: 2 },
  strong: { fontWeight: '700', color: colors.text },
  totals: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.md, flexWrap: 'wrap', gap: space.sm },
});
