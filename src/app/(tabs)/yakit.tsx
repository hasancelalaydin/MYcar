import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MonthlySpend } from '@/components/MonthlySpend';
import { Card, EmptyState, Fab, Row, SectionTitle, Stat, TabScreen } from '@/components/ui';
import { VehicleSwitcher } from '@/components/VehicleSwitcher';
import { consumptionStats, fuelCostPerKm, monthlySpend } from '@/lib/analytics';
import { formatDate, monthKey, todayISO } from '@/lib/date';
import { formatKm, formatMoney, formatNumber } from '@/lib/format';
import { energyWords, FUEL_UNIT } from '@/lib/knowledge';
import { useStore } from '@/lib/store';
import { colors, space } from '@/theme';

export default function FuelScreen() {
  const { data, activeVehicle: vehicle } = useStore();

  const records = useMemo(
    () => (vehicle ? data.fuel.filter((r) => r.vehicleId === vehicle.id).sort((a, b) => b.date.localeCompare(a.date) || b.km - a.km) : []),
    [data.fuel, vehicle],
  );
  const months = useMemo(() => (vehicle ? monthlySpend(data, vehicle.id, 12) : []), [data, vehicle]);

  if (!vehicle) {
    return (
      <TabScreen title="Yakıt Takibi">
        <EmptyState icon="car-sport" title="Önce aracını ekle" body="Yakıt kaydı tutabilmek için bir araç eklemelisin." action="Araç ekle" onAction={() => router.push('/arac/ekle')} />
      </TabScreen>
    );
  }

  const unit = FUEL_UNIT[vehicle.fuelType];
  const electric = vehicle.fuelType === 'elektrik';
  const words = energyWords(vehicle.fuelType);
  const { segments, outliers, average: avg } = consumptionStats(records);
  const perSegment = new Map(segments.map((x) => [`${x.toKm}|${x.date}`, x]));
  const costPerKm = fuelCostPerKm(records);
  const thisMonth = records.filter((r) => monthKey(r.date) === monthKey(todayISO()));
  const monthTotal = thisMonth.reduce((s, r) => s + r.total, 0);
  const monthLiters = thisMonth.reduce((s, r) => s + r.liters, 0);

  return (
    <TabScreen
      title={words.screen}
      subtitle={`${vehicle.brand} ${vehicle.model} · tüketim ve harcama`}
      footer={<Fab label={words.add} onPress={() => router.push('/yakit/ekle')} />}>
      <VehicleSwitcher />

      {records.length === 0 ? (
        <EmptyState
          icon={words.icon}
          title={`Henüz ${words.lower} kaydı yok`}
          body={
            electric
              ? 'Her şarjda tutarı ve km’yi gir. Kayıtlar arasındaki km’den gerçek tüketimin hesaplanır.'
              : 'Her yakıt alımında tutarı ve km’yi gir, istersen fişin fotoğrafını ekle. Kayıtlar arasındaki km’den gerçek tüketimin hesaplanır.'
          }
          action={electric ? 'İlk şarjını ekle' : 'İlk yakıt alımını ekle'}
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
                sub={avg ? `${unit}/100 km` : records.length > 1 ? 'km farkı gerekli' : electric ? '2 şarj gerekli' : '2 alım gerekli'}
              />
              <Stat label="Km başı" value={costPerKm ? `${formatNumber(costPerKm, 2)} ₺` : '—'} sub={costPerKm ? `${words.lower} maliyeti` : electric ? '2 şarj gerekli' : '2 alım gerekli'} />
            </View>
          </Card>

          <SectionTitle>Aylık {words.lower} harcaması</SectionTitle>
          <Card>
            <MonthlySpend months={months.map((m) => ({ key: m.key, values: [m.fuel] }))} series={[{ label: words.noun, color: colors.warning }]} />
          </Card>

          <SectionTitle>{words.list}</SectionTitle>
          <Card style={{ paddingVertical: space.xs }}>
            {records.map((r, i) => {
              const seg = perSegment.get(`${r.km}|${r.date}`);
              return (
              <Row
                key={r.id}
                icon={r.receiptUri ? 'receipt' : words.icon}
                iconColor={colors.warning}
                iconBg={colors.warningSoft}
                title={`${formatNumber(r.liters, 2)} ${unit} · ${formatNumber(r.pricePerLiter, 2)} ₺/${unit}`}
                subtitle={`${formatDate(r.date)} · ${formatKm(r.km)}${r.station ? ` · ${r.station}` : ''}${seg ? ` · ${formatNumber(seg.per100, 1)} ${unit}/100 km${outliers.has(seg) ? ' (olağan dışı)' : ''}` : ''}`}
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
