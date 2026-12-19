import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BarChart } from '@/components/BarChart';
import { Card, EmptyState, Fab, Row, SectionTitle, Stat, TabScreen } from '@/components/ui';
import { VehicleSwitcher } from '@/components/VehicleSwitcher';
import { averageConsumption, consumptionSegments, monthlySpend } from '@/lib/analytics';
import { formatDate, MONTHS_SHORT, monthKey, todayISO } from '@/lib/date';
import { formatKm, formatMoney, formatNumber } from '@/lib/format';
import { FUEL_UNIT } from '@/lib/knowledge';
import { useStore } from '@/lib/store';
import { colors, space } from '@/theme';

export default function FuelScreen() {
  const { data, activeVehicle: vehicle } = useStore();

  const records = useMemo(
    () => (vehicle ? data.fuel.filter((r) => r.vehicleId === vehicle.id).sort((a, b) => b.date.localeCompare(a.date) || b.km - a.km) : []),
    [data.fuel, vehicle],
  );
  const segments = useMemo(() => consumptionSegments(records), [records]);
  const months = useMemo(() => (vehicle ? monthlySpend(data, vehicle.id, 6) : []), [data, vehicle]);

  if (!vehicle) {
    return (
      <TabScreen title="Yakıt Takibi">
        <EmptyState icon="car-sport" title="Önce aracını ekle" body="Yakıt kaydı tutabilmek için bir araç eklemelisin." action="Araç ekle" onAction={() => router.push('/arac/ekle')} />
      </TabScreen>
    );
  }

  const unit = FUEL_UNIT[vehicle.fuelType];
  const avg = averageConsumption(segments);
  const last = segments[segments.length - 1];
  const thisMonth = records.filter((r) => monthKey(r.date) === monthKey(todayISO()));
  const monthTotal = thisMonth.reduce((s, r) => s + r.total, 0);
  const monthLiters = thisMonth.reduce((s, r) => s + r.liters, 0);
  const perSegment = new Map(segments.map((x) => [`${x.toKm}|${x.date}`, x.per100]));

  return (
    <TabScreen
      title="Yakıt Takibi"
      subtitle={`${vehicle.brand} ${vehicle.model} · tüketim ve harcama`}
      footer={<Fab label="Yakıt ekle" onPress={() => router.push('/yakit/ekle')} />}>
      <VehicleSwitcher />

      {records.length === 0 ? (
        <EmptyState
          icon="water"
          title="Henüz yakıt kaydı yok"
          body="Her yakıt alımında km, litre ve tutarı gir, istersen fişin fotoğrafını ekle. İki alım arasındaki km’den gerçek tüketimin hesaplanır."
          action="İlk yakıt alımını ekle"
          onAction={() => router.push('/yakit/ekle')}
        />
      ) : (
        <>
          <Card style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <Stat label="Bu ay harcama" value={formatMoney(monthTotal)} sub={`${formatNumber(monthLiters, 1)} ${unit}`} />
              <Stat
                label="Ort. tüketim"
                value={avg ? `${formatNumber(avg, 1)}` : '—'}
                sub={avg ? `${unit}/100 km` : records.length < 2 ? '2 kayıt gerekli' : 'km farkı gerekli'}
              />
              <Stat label="Son alım" value={last ? formatNumber(last.per100, 1) : '—'} sub={last ? `${unit}/100 km` : ' '} />
            </View>
          </Card>

          <SectionTitle>Aylık yakıt harcaması</SectionTitle>
          <Card>
            <BarChart
              data={months.map((m) => ({ label: MONTHS_SHORT[Number(m.key.slice(5, 7)) - 1], values: [m.fuel] }))}
              series={[{ label: 'Yakıt', color: colors.warning }]}
            />
          </Card>

          <SectionTitle>Yakıt alımları</SectionTitle>
          <Card style={{ paddingVertical: space.xs }}>
            {records.map((r, i) => {
              const per100 = perSegment.get(`${r.km}|${r.date}`);
              return (
                <Row
                  key={r.id}
                  icon={r.receiptUri ? 'receipt' : 'water'}
                  iconColor={colors.warning}
                  iconBg={colors.warningSoft}
                  title={`${formatNumber(r.liters, 2)} ${unit} · ${formatNumber(r.pricePerLiter, 2)} ₺/${unit}`}
                  subtitle={`${formatDate(r.date)} · ${formatKm(r.km)}${r.station ? ` · ${r.station}` : ''}${per100 ? ` · ${formatNumber(per100, 1)} ${unit}/100 km` : ''}`}
                  right={
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={st.cost}>{formatMoney(r.total)}</Text>
                    </View>
                  }
                  onPress={() => router.push(`/yakit/ekle?id=${r.id}`)}
                  last={i === records.length - 1}
                />
              );
            })}
          </Card>
        </>
      )}
    </TabScreen>
  );
}

const st = StyleSheet.create({
  cost: { fontSize: 15, fontWeight: '700', color: colors.text },
});
