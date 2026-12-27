import * as Notifications from 'expo-notifications';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Badge, Button, Card, EmptyState, Icon, IconCircle, SectionTitle, TabScreen } from '@/components/ui';
import { VehicleSwitcher } from '@/components/VehicleSwitcher';
import { daysUntil, formatDateLong, relativeDays } from '@/lib/date';
import { notify } from '@/lib/dialog';
import { formatMoney } from '@/lib/format';
import { DOC_INFO, docDescription, DOC_ORDER, kindOf } from '@/lib/knowledge';
import { ensureNotificationPermission, resetNotificationSignature, syncNotifications } from '@/lib/notifications';
import { useStore } from '@/lib/store';
import { colors, space, urgencyColor } from '@/theme';

export default function RemindersScreen() {
  const { data, activeVehicle: vehicle } = useStore();
  const [permission, setPermission] = useState<'granted' | 'denied' | 'unknown'>('unknown');

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') return;
      Notifications.getPermissionsAsync()
        .then((p) => setPermission(p.granted ? 'granted' : 'denied'))
        .catch(() => {});
    }, []),
  );

  const enable = async () => {
    const ok = await ensureNotificationPermission();
    setPermission(ok ? 'granted' : 'denied');
    if (ok) {
      resetNotificationSignature();
      await syncNotifications(data);
      notify('Bildirimler açık', 'Belgelerinin bitişinden önce seni uyaracağız.');
    } else {
      notify('İzin verilmedi', 'Bildirimleri açmak için telefonunun Ayarlar > Bildirimler > MYcar bölümüne gidebilirsin.');
    }
  };

  if (!vehicle) {
    return (
      <TabScreen title="Hatırlatıcılar">
        <EmptyState icon="car-sport" title="Önce aracını ekle" body="Hatırlatıcılar her araç için ayrı tutulur." action="Araç ekle" onAction={() => router.push('/arac/ekle')} />
      </TabScreen>
    );
  }

  const docs = data.docs.filter((d) => d.vehicleId === vehicle.id);

  return (
    <TabScreen title="Hatırlatıcılar" subtitle="Sigorta, kasko, muayene ve vergi">
      <VehicleSwitcher />

      {permission === 'denied' ? (
        <Card style={st.banner}>
          <Icon name="notifications-off" size={22} color={colors.warning} />
          <View style={{ flex: 1 }}>
            <Text style={st.bannerTitle}>Bildirimler kapalı</Text>
            <Text style={st.muted}>Tarihi yaklaşan işlemler için uyarı alabilmek için bildirimlere izin ver.</Text>
          </View>
          <Button title="Aç" small onPress={enable} />
        </Card>
      ) : null}

      {DOC_ORDER.map((type) => {
        const info = DOC_INFO[type];
        const ofType = docs.filter((d) => d.type === type).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
        if (ofType.length === 0) {
          return (
            <Card key={type} style={st.docCard} onPress={() => router.push(`/belge/ekle?type=${type}`)}>
              <IconCircle name={info.icon} color={colors.textFaint} bg={colors.bg} size={44} />
              <View style={{ flex: 1 }}>
                <View style={st.titleRow}>
                  <Text style={st.docTitle}>{info.label}</Text>
                  {info.mandatory ? <Text style={st.mandatory}>Zorunlu</Text> : null}
                </View>
                <Text style={st.muted}>Bitiş tarihi eklenmedi</Text>
              </View>
              <View style={st.addPill}>
                <Icon name="add" size={16} color={colors.primary} />
                <Text style={st.addText}>Ekle</Text>
              </View>
            </Card>
          );
        }
        return ofType.map((doc) => {
          const n = daysUntil(doc.expiryDate);
          const u = urgencyColor(n);
          return (
            <Card key={doc.id} style={st.docCard} onPress={() => router.push(`/belge/ekle?id=${doc.id}`)}>
              <IconCircle name={info.icon} color={info.color} bg={`${info.color}1A`} size={44} />
              <View style={{ flex: 1 }}>
                <View style={st.titleRow}>
                  <Text style={st.docTitle}>{info.label}</Text>
                </View>
                <Text style={st.muted}>
                  Son gün: {formatDateLong(doc.expiryDate)}
                  {doc.company ? ` · ${doc.company}` : ''}
                  {doc.cost ? ` · ${formatMoney(doc.cost)}` : ''}
                </Text>
              </View>
              <Badge text={n < 0 ? info.expiredBadge : relativeDays(doc.expiryDate)} fg={u.fg} bg={u.bg} />
            </Card>
          );
        });
      })}

      <SectionTitle>Bilmen gerekenler</SectionTitle>
      <Card style={{ gap: space.md }}>
        {DOC_ORDER.map((t) => (
          <View key={t} style={{ flexDirection: 'row', gap: space.sm }}>
            <Icon name={DOC_INFO[t].icon} size={18} color={DOC_INFO[t].color} />
            <Text style={[st.muted, { flex: 1 }]}>
              <Text style={{ fontWeight: '700', color: colors.text }}>{DOC_INFO[t].label}: </Text>
              {docDescription(t, kindOf(vehicle))}
            </Text>
          </View>
        ))}
        <Text style={st.footnote}>
          Bitiş tarihinden önce bildirim gönderilir.
        </Text>
      </Card>
    </TabScreen>
  );
}

const st = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.warningSoft },
  bannerTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  docCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  docTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  mandatory: { fontSize: 11, fontWeight: '700', color: colors.danger },
  muted: { fontSize: 13, color: colors.textMuted, marginTop: 2, lineHeight: 19 },
  addPill: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.primarySoft },
  addText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  footnote: { fontSize: 12, color: colors.textFaint, lineHeight: 17 },
});
