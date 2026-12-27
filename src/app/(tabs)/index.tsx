import { router } from 'expo-router';
import { useMemo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge, Button, Card, Icon, IconCircle, SectionTitle, TabScreen, VehicleAvatar } from '@/components/ui';
import { VehicleSwitcher } from '@/components/VehicleSwitcher';
import { analyze, currentKm, lastFuelRecord, statusLine, upcomingDocs } from '@/lib/analytics';
import { daysUntil, formatDate, monthKey, relativeDays, todayISO } from '@/lib/date';
import { formatKm, formatMoney, formatNumber } from '@/lib/format';
import { DOC_INFO, DOC_ORDER, energyWords, FUEL_LABEL, FUEL_UNIT, priceKeyFor, seasonalTips } from '@/lib/knowledge';
import { provinceName } from '@/lib/opet';
import { useStore } from '@/lib/store';
import { colors, radius, shadow, space, urgencyColor } from '@/theme';

export default function HomeScreen() {
  const { data, activeVehicle: vehicle } = useStore();

  const name = data.settings.userName.trim();
  const greeting = name ? `Merhaba, ${name.split(' ')[0]}` : 'Merhaba';

  if (!vehicle) {
    return (
      <TabScreen title={greeting} subtitle="MYcar’a hoş geldin" right={<SettingsButton />}>
        <View style={[s.hero, { paddingVertical: space.xl }]}>
          <IconCircle name="car-sport" color={colors.white} bg="rgba(255,255,255,0.18)" size={64} />
          <Text style={[s.heroTitle, { marginTop: space.md }]}>Dijital araç asistanın</Text>
          <Text style={s.heroText}>
            Sigorta, kasko ve muayene tarihlerini hatırlatır; bakım ve yakıt masraflarını yapay zekâ ile analiz eder, arızaların olası nedenini tahmin eder.
          </Text>
          <Button title="İlk aracını ekle" icon="add" variant="secondary" onPress={() => router.push('/arac/ekle')} style={{ marginTop: space.lg, alignSelf: 'stretch' }} />
        </View>
        <SectionTitle>Nasıl çalışır?</SectionTitle>
        {[
          { icon: 'car-sport', t: '1. Aracını ekle', b: 'Model listesinden markanı ve modelini seç, plakanı ve km bilgini gir.' },
          { icon: 'notifications', t: '2. Tarihleri gir', b: 'Trafik sigortası, kasko ve muayene bitiş tarihlerini ekle; zamanı gelince bildirim al.' },
          { icon: 'analytics', t: '3. Kayıt tut, tasarruf et', b: 'Yakıt ve bakım kayıtların ile tüketimini ve masraflarını gör.' },
        ].map((x) => (
          <Card key={x.t} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
            <IconCircle name={x.icon} color={colors.primary} bg={colors.primarySoft} />
            <View style={{ flex: 1 }}>
              <Text style={s.stepTitle}>{x.t}</Text>
              <Text style={s.muted}>{x.b}</Text>
            </View>
          </Card>
        ))}
      </TabScreen>
    );
  }

  return <Dashboard greeting={greeting} />;
}

function SettingsButton() {
  return (
    <Pressable onPress={() => router.push('/ayarlar')} hitSlop={10} style={s.iconBtn} accessibilityLabel="Ayarlar">
      <Icon name="settings-outline" size={22} color={colors.text} />
    </Pressable>
  );
}

function Dashboard({ greeting }: { greeting: string }) {
  const { data, activeVehicle } = useStore();
  const vehicle = activeVehicle!;
  const km = currentKm(vehicle, data);
  const summary = useMemo(() => analyze(data, vehicle), [data, vehicle]);
  const docs = upcomingDocs(data, vehicle.id);
  const missingDoc = DOC_ORDER.find((t) => !docs.some((d) => d.type === t));
  const parking = data.parking.find((p) => p.vehicleId === vehicle.id);

  const words = energyWords(vehicle.fuelType);
  const unit = FUEL_UNIT[vehicle.fuelType];
  const priceKey = priceKeyFor(vehicle.fuelType);
  const prices = data.settings.fuelPrices;
  // Elektrikte ortak pompa fiyatı olmadığından son şarjın birim fiyatı gösterilir
  const lastCharge = priceKey ? undefined : lastFuelRecord(data, vehicle.id);
  const price = priceKey ? prices[priceKey] : lastCharge?.pricePerLiter;

  const thisMonth = monthKey(todayISO());
  const monthBucket = summary.months.find((m) => m.key === thisMonth);
  const monthTotal = (monthBucket?.fuel ?? 0) + (monthBucket?.maintenance ?? 0);

  const agenda = [
    ...summary.insights.filter((i) => i.level === 'kritik' || i.level === 'uyari').slice(0, 2),
    ...seasonalTips(new Date(), vehicle).slice(0, 1).map((t) => ({ ...t, level: 'bilgi' as const })),
  ];

  return (
    <TabScreen title={greeting} subtitle={statusLine(summary.insights)} right={<SettingsButton />}>
      <VehicleSwitcher />

      <Pressable style={s.hero} onPress={() => router.push(`/arac/ekle?id=${vehicle.id}`)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <VehicleAvatar vehicle={vehicle} size={56} color={colors.white} bg="rgba(255,255,255,0.18)" />
          <View style={{ flex: 1 }}>
            <Text style={s.heroTitle} numberOfLines={1}>
              {vehicle.brand} {vehicle.model}
            </Text>
            <Text style={s.heroText}>
              {[vehicle.year, vehicle.bodyType, FUEL_LABEL[vehicle.fuelType]].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>
        <View style={s.heroStats}>
          <View style={{ flexShrink: 1 }}>
            <Text style={s.heroSmall}>Plaka</Text>
            <Text style={s.heroPlate} numberOfLines={1}>
              {vehicle.plate}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={s.heroSmall}>Kilometre</Text>
            <Text style={s.heroKm}>{formatKm(km)}</Text>
          </View>
        </View>
      </Pressable>

      <View style={{ flexDirection: 'row', gap: space.md }}>
        <Card style={{ flex: 1 }} onPress={() => router.push(priceKey ? '/ayarlar' : '/yakit')}>
          <View style={s.cardHead}>
            <Icon name={words.icon} size={16} color={colors.warning} />
            <Text style={s.cardHeadText}>{priceKey ? `Güncel ${FUEL_LABEL[priceKey]}` : 'Son şarj fiyatı'}</Text>
          </View>
          {price ? (
            <>
              <Text style={s.bigValue}>
                {formatNumber(price, 2)} <Text style={s.unit}>₺/{unit}</Text>
              </Text>
              <Text style={s.tiny} numberOfLines={1}>
                {lastCharge
                  ? formatDate(lastCharge.date)
                  : priceKey === 'lpg'
                    ? `${prices.lpgManual ? 'Elle girildi' : 'Son alımından'}${prices.lpgDate ? ` · ${formatDate(prices.lpgDate)}` : ''}`
                    : prices.source === 'api'
                      ? `Opet · ${provinceName(data.settings.fuelProvince)}`
                      : 'Son bilinen fiyat'}
              </Text>
            </>
          ) : (
            <Text style={[s.tiny, { marginTop: 6 }]}>{priceKey === 'lpg' ? 'Fiyat girmek için dokun' : priceKey ? 'Fiyat yükleniyor…' : 'İlk şarjını ekle'}</Text>
          )}
        </Card>
        <Card style={{ flex: 1 }} onPress={() => router.push('/analiz')}>
          <View style={s.cardHead}>
            <Icon name="wallet" size={16} color={colors.primary} />
            <Text style={s.cardHeadText}>Bu ay harcama</Text>
          </View>
          <Text style={s.bigValue}>{formatMoney(monthTotal)}</Text>
          <Text style={s.tiny}>
            {summary.avgPer100 ? `Ort. ${formatNumber(summary.avgPer100, 1)} ${unit}/100 km` : 'Analiz için dokun'}
          </Text>
        </Card>
      </View>

      <View style={s.quickGrid}>
        {[
          { icon: words.icon, label: words.add, color: colors.warning, bg: colors.warningSoft, go: '/yakit/ekle' as const },
          { icon: 'construct', label: 'Bakım ekle', color: colors.primary, bg: colors.primarySoft, go: '/bakim/ekle' as const },
          { icon: 'location', label: parking ? 'Aracım nerede?' : 'Park yerim', color: colors.accent, bg: colors.accentSoft, go: '/park' as const },
          { icon: 'sparkles', label: 'Akıllı analiz', color: '#9333EA', bg: '#F3E8FF', go: '/analiz' as const },
        ].map((q) => (
          <Pressable key={q.label} style={({ pressed }) => [s.quick, pressed && { opacity: 0.8 }]} onPress={() => router.push(q.go)}>
            <IconCircle name={q.icon} color={q.color} bg={q.bg} size={42} />
            <Text style={s.quickText} numberOfLines={1}>
              {q.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Card style={s.aiCard} onPress={() => router.push('/asistan')}>
        <IconCircle name="sparkles" color={colors.white} bg="#7C3AED" size={42} />
        <View style={{ flex: 1 }}>
          <Text style={s.stepTitle}>Yapay zekâ arıza asistanı</Text>
          <Text style={s.muted}>Aracında bir belirti mi var? Yaz, olası nedenini söyleyeyim.</Text>
        </View>
        <Icon name="chevron-forward" size={18} color={colors.textFaint} />
      </Card>

      <SectionTitle action="Tümü" onAction={() => router.push('/belgeler')}>
        Yaklaşan hatırlatmalar
      </SectionTitle>
      <Card style={{ paddingVertical: space.sm }}>
        {docs.length === 0 ? (
          <Text style={[s.muted, { paddingVertical: space.md }]}>Henüz hatırlatıcı yok. Sigorta, kasko, muayene ve MTV tarihlerini ekleyerek başla.</Text>
        ) : (
          docs.slice(0, 4).map((d, i, arr) => {
            const n = daysUntil(d.expiryDate);
            const u = urgencyColor(n);
            return (
              <Pressable
                key={d.id}
                onPress={() => router.push(`/belge/ekle?id=${d.id}`)}
                style={[s.reminderRow, i < arr.length - 1 && s.rowBorder]}>
                <View style={[s.dot, { backgroundColor: u.fg }]} />
                <View style={{ flex: 1 }}>
                  <Text style={s.reminderTitle}>{DOC_INFO[d.type].label}</Text>
                  <Text style={s.tiny}>{formatDate(d.expiryDate)}</Text>
                </View>
                <Badge text={relativeDays(d.expiryDate)} fg={u.fg} bg={u.bg} />
              </Pressable>
            );
          })
        )}
        {missingDoc ? (
          <Pressable onPress={() => router.push(`/belge/ekle?type=${missingDoc}`)} style={s.addMissing}>
            <Icon name="add-circle" size={18} color={colors.primary} />
            <Text style={s.addMissingText}>Hatırlatıcı ekle</Text>
          </Pressable>
        ) : null}
      </Card>

      <SectionTitle>Gündem</SectionTitle>
      {agenda.map((a, i) => {
        const tone =
          a.level === 'kritik'
            ? { fg: colors.danger, bg: colors.dangerSoft }
            : a.level === 'uyari'
              ? { fg: colors.warning, bg: colors.warningSoft }
              : { fg: colors.info, bg: colors.infoSoft };
        return (
          <Card key={i} style={{ flexDirection: 'row', gap: space.md }} onPress={a.level === 'bilgi' ? undefined : () => router.push('/analiz')}>
            <IconCircle name={a.icon} color={tone.fg} bg={tone.bg} size={38} />
            <View style={{ flex: 1 }}>
              <Text style={s.stepTitle}>{a.title}</Text>
              <Text style={s.muted}>{a.body}</Text>
            </View>
          </Card>
        );
      })}
    </TabScreen>
  );
}

const s = StyleSheet.create({
  iconBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow },
  hero: { backgroundColor: colors.primaryDark, borderRadius: radius.xl, padding: space.lg, gap: space.md, alignItems: 'stretch' },
  heroTitle: { color: colors.white, fontSize: 20, fontWeight: '800' },
  heroText: { color: 'rgba(255,255,255,0.8)', fontSize: 14, marginTop: 2, lineHeight: 20 },
  heroStats: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: space.md },
  heroSmall: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  heroKm: { color: colors.white, fontSize: 20, fontWeight: '800' },
  heroPlate: {
    color: colors.white,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
    letterSpacing: 1,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, Consolas, monospace' }),
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardHeadText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  bigValue: { fontSize: 22, fontWeight: '800', color: colors.text, marginTop: 6 },
  unit: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  tiny: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  muted: { fontSize: 13, color: colors.textMuted, lineHeight: 19, marginTop: 2 },
  stepTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  quickGrid: { flexDirection: 'row', gap: space.sm },
  quick: { flex: 1, backgroundColor: colors.card, borderRadius: radius.lg, paddingVertical: space.md, alignItems: 'center', gap: 6, ...shadow },
  quickText: { fontSize: 11, fontWeight: '600', color: colors.text },
  reminderRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  reminderTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  dot: { width: 10, height: 10, borderRadius: 5 },
  addMissing: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  aiCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: '#F5F3FF', borderWidth: 1, borderColor: '#DDD6FE' },
  addMissingText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
});
