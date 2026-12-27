import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge, Card, EmptyState, Fab, Icon, Row, SectionTitle, TabScreen, VehicleAvatar } from '@/components/ui';
import { currentKm } from '@/lib/analytics';
import { formatKm } from '@/lib/format';
import { energyWords, FUEL_LABEL } from '@/lib/knowledge';
import { useStore } from '@/lib/store';
import { colors, space } from '@/theme';

export default function VehiclesScreen() {
  const { data, activeVehicle, setActiveVehicle } = useStore();

  return (
    <TabScreen
      title="Araçlarım"
      subtitle={data.vehicles.length ? `${data.vehicles.length} araç kayıtlı` : undefined}
      footer={data.vehicles.length ? <Fab label="Araç ekle" onPress={() => router.push('/arac/ekle')} /> : undefined}>
      {data.vehicles.length === 0 ? (
        <EmptyState
          icon="car-sport"
          title="Henüz araç eklemedin"
          body="Model listesinden aracını seç; tüm hatırlatma, bakım ve yakıt kayıtların bu araca bağlı tutulur."
          action="Araç ekle"
          onAction={() => router.push('/arac/ekle')}
        />
      ) : (
        data.vehicles.map((v) => {
          const active = v.id === activeVehicle?.id;
          const counts = {
            fuel: data.fuel.filter((r) => r.vehicleId === v.id).length,
            maint: data.maintenance.filter((r) => r.vehicleId === v.id).length,
            docs: data.docs.filter((r) => r.vehicleId === v.id).length,
          };
          return (
            <Card key={v.id} style={[st.card, active && st.active]} onPress={() => setActiveVehicle(v.id)}>
              <View style={st.top}>
                <Pressable onPress={() => router.push(`/arac/ekle?id=${v.id}`)} hitSlop={6} accessibilityLabel="Araç fotoğrafını değiştir">
                  <VehicleAvatar vehicle={v} size={56} color={active ? colors.white : colors.primary} bg={active ? colors.primary : colors.primarySoft} />
                </Pressable>
                <View style={{ flex: 1 }}>
                  <Text style={st.title}>
                    {v.brand} {v.model}
                  </Text>
                  <Text style={st.muted}>
                    {[v.plate, v.year, v.bodyType].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                {active ? <Badge text="Seçili" fg={colors.primary} bg={colors.primarySoft} /> : null}
              </View>
              <View style={st.meta}>
                <Meta icon="speedometer" text={formatKm(currentKm(v, data))} />
                <Meta icon={energyWords(v.fuelType).icon} text={FUEL_LABEL[v.fuelType]} />
                <Meta icon="document-text" text={`${counts.fuel + counts.maint + counts.docs} kayıt`} />
              </View>
              <Row
                icon="create-outline"
                title="Bilgileri düzenle"
                onPress={() => router.push(`/arac/ekle?id=${v.id}`)}
                right={<Icon name="chevron-forward" size={18} color={colors.textFaint} />}
                last
              />
            </Card>
          );
        })
      )}

      <SectionTitle>Diğer</SectionTitle>
      <Card style={{ paddingVertical: space.xs }}>
        <Row icon="location" iconColor={colors.accent} iconBg={colors.accentSoft} title="Park yerim" subtitle="Aracını nereye park ettiğini kaydet ve bul" onPress={() => router.push('/park')} right={<Icon name="chevron-forward" size={18} color={colors.textFaint} />} />
        <Row icon="sparkles" iconColor="#9333EA" iconBg="#F3E8FF" title="Akıllı analiz" subtitle="Masraf ve yakıt analizi, öneriler" onPress={() => router.push('/analiz')} right={<Icon name="chevron-forward" size={18} color={colors.textFaint} />} />
        <Row icon="settings" iconColor={colors.textMuted} iconBg={colors.bg} title="Ayarlar" subtitle="Bildirimler, yakıt fiyatları, şehir" onPress={() => router.push('/ayarlar')} right={<Icon name="chevron-forward" size={18} color={colors.textFaint} />} last />
      </Card>
    </TabScreen>
  );
}

function Meta({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={st.metaItem}>
      <Icon name={icon} size={14} color={colors.textMuted} />
      <Text style={st.metaText}>{text}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  card: { gap: space.md, paddingBottom: 0, borderWidth: 2, borderColor: 'transparent' },
  active: { borderColor: colors.primary },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
  muted: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  meta: { flexDirection: 'row', gap: space.lg, flexWrap: 'wrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
});
