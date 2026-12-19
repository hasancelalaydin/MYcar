import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, Card, EmptyState, Fab, Row, SectionTitle, Stat, TabScreen } from '@/components/ui';
import { VehicleSwitcher } from '@/components/VehicleSwitcher';
import { predictedText } from '@/lib/ai/usage';
import { maintenanceDue } from '@/lib/analytics';
import { addMonths, formatDate, monthKey, monthLabel, todayISO } from '@/lib/date';
import { formatKm, formatMoney, formatNumber } from '@/lib/format';
import { templateFor } from '@/lib/knowledge';
import { useStore } from '@/lib/store';
import { colors, space } from '@/theme';

export default function MaintenanceScreen() {
  const { data, activeVehicle: vehicle } = useStore();

  const records = useMemo(
    () =>
      vehicle
        ? data.maintenance.filter((r) => r.vehicleId === vehicle.id).sort((a, b) => b.date.localeCompare(a.date) || b.km - a.km)
        : [],
    [data.maintenance, vehicle],
  );
  const due = useMemo(() => (vehicle ? maintenanceDue(data, vehicle) : []), [data, vehicle]);

  if (!vehicle) {
    return (
      <TabScreen title="Bakım Defteri">
        <EmptyState icon="car-sport" title="Önce aracını ekle" body="Bakım kaydı tutabilmek için bir araç eklemelisin." action="Araç ekle" onAction={() => router.push('/arac/ekle')} />
      </TabScreen>
    );
  }

  const yearAgo = addMonths(todayISO(), -12);
  const total12 = records.filter((r) => r.date >= yearAgo).reduce((s, r) => s + r.cost, 0);
  const totalAll = records.reduce((s, r) => s + r.cost, 0);

  const groups: { key: string; items: typeof records; total: number }[] = [];
  for (const r of records) {
    const key = monthKey(r.date);
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = { key, items: [], total: 0 };
      groups.push(g);
    }
    g.items.push(r);
    g.total += r.cost;
  }

  return (
    <TabScreen
      title="Bakım Defteri"
      subtitle={`${vehicle.brand} ${vehicle.model} · bakım ve onarımlar`}
      footer={<Fab label="Kayıt ekle" onPress={() => router.push('/bakim/ekle')} />}>
      <VehicleSwitcher />

      {records.length === 0 ? (
        <EmptyState
          icon="construct"
          title="Bakım defterin boş"
          body="Yağ değişimi, lastik, fren veya bir arıza onarımı… Her işlemi tarih, km ve maliyetiyle kaydet. MYcar bir sonraki bakımın zamanını senin için takip etsin."
          action="İlk kaydı ekle"
          onAction={() => router.push('/bakim/ekle')}
        />
      ) : (
        <>
          <Card style={{ flexDirection: 'row', gap: space.md }}>
            <Stat label="Son 12 ay" value={formatMoney(total12)} />
            <Stat label="Toplam" value={formatMoney(totalAll)} />
            <Stat label="Kayıt" value={String(records.length)} />
          </Card>

          {due.length > 0 ? (
            <>
              <SectionTitle>Sıradaki bakımlar</SectionTitle>
              <Card style={{ paddingVertical: space.xs }}>
                {due.map((d, i) => {
                  const tone =
                    d.status === 'gecti'
                      ? { fg: colors.danger, bg: colors.dangerSoft, t: 'Zamanı geçti' }
                      : d.status === 'yaklasti'
                        ? { fg: colors.warning, bg: colors.warningSoft, t: 'Yaklaşıyor' }
                        : { fg: colors.accent, bg: colors.accentSoft, t: 'Zamanı var' };
                  const parts: string[] = [];
                  if (d.kmLeft !== undefined) parts.push(d.kmLeft > 0 ? `${formatNumber(d.kmLeft)} km kaldı` : `${formatNumber(-d.kmLeft)} km geçti`);
                  if (d.lastRecord.nextDate) parts.push(formatDate(d.lastRecord.nextDate));
                  else if (d.predictedDate) parts.push(predictedText(d.predictedDate));
                  return (
                    <Row
                      key={d.category}
                      icon={templateFor(d.category).icon}
                      iconColor={tone.fg}
                      iconBg={tone.bg}
                      title={d.title}
                      subtitle={parts.join(' · ')}
                      right={<Badge text={tone.t} fg={tone.fg} bg={tone.bg} />}
                      last={i === due.length - 1}
                    />
                  );
                })}
              </Card>
            </>
          ) : null}

          {groups.map((g) => (
            <View key={g.key} style={{ gap: space.sm }}>
              <View style={st.groupHead}>
                <Text style={st.groupTitle}>{monthLabel(g.key)}</Text>
                <Text style={st.groupTotal}>{formatMoney(g.total)}</Text>
              </View>
              <Card style={{ paddingVertical: space.xs }}>
                {g.items.map((r, i) => (
                  <Row
                    key={r.id}
                    icon={templateFor(r.category).icon}
                    iconColor={r.category === 'onarim' ? colors.danger : colors.primary}
                    iconBg={r.category === 'onarim' ? colors.dangerSoft : colors.primarySoft}
                    title={r.title}
                    subtitle={`${formatDate(r.date)} · ${formatKm(r.km)}${r.workshop ? ` · ${r.workshop}` : ''}`}
                    right={<Text style={st.cost}>{formatMoney(r.cost)}</Text>}
                    onPress={() => router.push(`/bakim/ekle?id=${r.id}`)}
                    last={i === g.items.length - 1}
                  />
                ))}
              </Card>
            </View>
          ))}
        </>
      )}
    </TabScreen>
  );
}

const st = StyleSheet.create({
  groupHead: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm, paddingHorizontal: 2 },
  groupTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  groupTotal: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  cost: { fontSize: 15, fontWeight: '700', color: colors.text },
});
