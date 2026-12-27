import Constants from 'expo-constants';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Field, FieldLabel, FormScreen, Icon, SectionTitle } from '@/components/ui';
import { fold } from '@/lib/catalog';
import { todayISO } from '@/lib/date';
import { confirm, notify } from '@/lib/dialog';
import { formatNumber, parseDecimal } from '@/lib/format';
import { PROVINCES, provinceName } from '@/lib/opet';
import { resetNotificationSignature, sendTestNotification } from '@/lib/notifications';
import { useStore } from '@/lib/store';
import { colors, radius, space } from '@/theme';

const DAY_OPTIONS = [60, 30, 15, 7, 3, 1];

function updatedText(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay ? `bugün ${time}` : `${d.toLocaleDateString('tr-TR')} ${time}`;
}

export default function SettingsScreen() {
  const { data, updateSettings, updateFuelPrices, refreshFuelPrices, resetAll } = useStore();
  const { settings } = data;
  const prices = settings.fuelPrices;

  const [name, setName] = useState(settings.userName);
  const [lpg, setLpg] = useState(prices.lpg ? prices.lpg.toFixed(2).replace('.', ',') : '');
  const [pickCity, setPickCity] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const cities = useMemo(() => {
    const q = fold(cityQuery);
    return q ? PROVINCES.filter(([, n]) => fold(n).includes(q)) : PROVINCES;
  }, [cityQuery]);

  const refresh = async () => {
    setRefreshing(true);
    const ok = await refreshFuelPrices();
    setRefreshing(false);
    if (!ok) notify('Güncellenemedi', 'İnternet bağlantını kontrol edip tekrar dene. Son bilinen fiyatlar gösterilmeye devam eder.');
  };

  const chooseCity = (code: number) => {
    // Yeni şehrin fiyatı gelene kadar eldeki fiyat "son bilinen" olarak gösterilir
    if (code !== settings.fuelProvince) updateSettings({ fuelProvince: code, fuelPrices: { ...prices, source: undefined } });
    setPickCity(false);
    setCityQuery('');
  };

  const saveLpg = () => {
    const v = parseDecimal(lpg);
    if (v === undefined || v <= 0 || v > 500) return notify('Geçersiz fiyat', 'LPG fiyatını ₺/litre olarak gir (ör. 30,50).');
    updateFuelPrices({ lpg: v, lpgDate: todayISO(), lpgManual: true });
    notify('Kaydedildi', 'LPG fiyatı güncellendi.');
  };

  const toggleDay = (d: number) => {
    const set = new Set(settings.notifyDaysBefore);
    if (set.has(d)) set.delete(d);
    else set.add(d);
    if (set.size === 0) return notify('En az bir seçim gerekli', 'Hatırlatma alabilmek için en az bir gün seç.');
    resetNotificationSignature();
    updateSettings({ notifyDaysBefore: [...set].sort((a, b) => b - a) });
  };

  const reset = async () => {
    const ok = await confirm('Tüm verileri sil', 'Araçların, kayıtların ve hatırlatıcıların kalıcı olarak silinecek. Bu işlem geri alınamaz.', 'Hepsini sil');
    if (!ok) return;
    await resetAll();
    setName('');
    setLpg('');
    notify('Silindi', 'Tüm veriler silindi.');
  };

  return (
    <FormScreen>
      <SectionTitle>Profil</SectionTitle>
      <Field
        label="Adın"
        value={name}
        onChangeText={setName}
        onEndEditing={() => updateSettings({ userName: name.trim() })}
        onBlur={() => updateSettings({ userName: name.trim() })}
        placeholder="Ana sayfada seni selamlayalım"
        autoCapitalize="words"
      />

      <SectionTitle>Güncel yakıt fiyatları</SectionTitle>
      <Card style={{ gap: space.md }}>
        <Text style={st.muted}>
          Fiyatlar Opet’in resmi fiyat listesinden otomatik alınır ve uygulama açıkken düzenli olarak yenilenir.
        </Text>

        <Pressable style={st.cityRow} onPress={() => setPickCity((v) => !v)}>
          <Icon name="location-outline" size={18} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={st.cityLabel}>Şehir</Text>
            <Text style={st.cityName}>{provinceName(settings.fuelProvince)}</Text>
          </View>
          <Text style={st.link}>{pickCity ? 'Kapat' : 'Değiştir'}</Text>
        </Pressable>

        {pickCity ? (
          <View style={{ gap: space.sm }}>
            <Field label="" value={cityQuery} onChangeText={setCityQuery} placeholder="Şehir ara" autoCorrect={false} />
            <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={st.cityList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
              {cities.map(([code, n]) => (
                <Pressable
                  key={code}
                  onPress={() => chooseCity(code)}
                  style={({ pressed }) => [st.cityItem, code === settings.fuelProvince && st.cityItemOn, pressed && { opacity: 0.7 }]}>
                  <Text style={[st.cityItemText, code === settings.fuelProvince && { color: colors.white }]}>{n}</Text>
                </Pressable>
              ))}
              {cities.length === 0 ? <Text style={st.muted}>Şehir bulunamadı.</Text> : null}
            </ScrollView>
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <PriceBox label="Benzin (95)" value={prices.benzin} />
          <PriceBox label="Motorin" value={prices.dizel} />
        </View>
        <Text style={st.muted}>
          {prices.source === 'api' && prices.updatedAt ? `Kaynak: Opet · Son güncelleme ${updatedText(prices.updatedAt)}` : prices.benzin || prices.dizel ? 'Son bilinen fiyatlar gösteriliyor.' : 'Henüz güncel fiyat alınamadı.'}
        </Text>
        <Button title="Şimdi güncelle" variant="secondary" icon="refresh" onPress={refresh} loading={refreshing} />

        <View style={st.divider} />
        <FieldLabel>LPG (₺/L)</FieldLabel>
        <Text style={st.muted}>Akaryakıt şirketleri LPG fiyatını ayrı yayınlar; LPG yakıt kaydı eklediğinde otomatik güncellenir.</Text>
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Field label="" value={lpg} onChangeText={setLpg} keyboardType="decimal-pad" placeholder="0,00" suffix="₺/L" />
          </View>
          <Button title="Kaydet" variant="secondary" onPress={saveLpg} disabled={!lpg.trim()} />
        </View>
      </Card>

      <SectionTitle>Bildirimler</SectionTitle>
      <Card style={{ gap: space.md }}>
        <FieldLabel>Bitişten kaç gün önce hatırlatılsın?</FieldLabel>
        <View style={st.wrap}>
          {DAY_OPTIONS.map((d) => {
            const on = settings.notifyDaysBefore.includes(d);
            return (
              <Pressable key={d} onPress={() => toggleDay(d)} style={[st.chip, on && st.chipOn]}>
                {on ? <Icon name="checkmark" size={14} color={colors.white} /> : null}
                <Text style={[st.chipText, on && { color: colors.white }]}>{d} gün</Text>
              </Pressable>
            );
          })}
        </View>
        {Platform.OS !== 'web' ? (
          <Button
            title="Test bildirimi gönder"
            variant="ghost"
            icon="notifications-outline"
            onPress={async () => {
              const ok = await sendTestNotification();
              if (!ok) notify('Bildirim izni yok', 'Telefonunun ayarlarından MYcar için bildirimlere izin ver.');
            }}
          />
        ) : null}
      </Card>

      <SectionTitle>Veriler</SectionTitle>
      <Card style={{ gap: space.md }}>
        <Text style={st.muted}>Tüm kayıtların yalnızca bu telefonda saklanır; hesap açman gerekmez.</Text>
        <Button title="Tüm verileri sil" variant="danger" icon="trash-outline" onPress={reset} />
      </Card>

      <Text style={st.version}>MYcar – Dijital Araç Asistanı · v{Constants.expoConfig?.version ?? '1.0.0'}</Text>
    </FormScreen>
  );
}

function PriceBox({ label, value }: { label: string; value?: number }) {
  return (
    <View style={st.priceBox}>
      <Text style={st.priceLabel}>{label}</Text>
      <Text style={st.priceValue}>
        {value ? formatNumber(value, 2) : '—'} <Text style={st.priceUnit}>₺/L</Text>
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  muted: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: colors.bg },
  cityLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  cityName: { fontSize: 16, color: colors.text, fontWeight: '700' },
  link: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  cityList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cityItem: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  cityItemOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  cityItemText: { fontSize: 13, fontWeight: '600', color: colors.text },
  priceBox: { flex: 1, padding: space.md, borderRadius: radius.md, backgroundColor: colors.warningSoft },
  priceLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  priceValue: { fontSize: 20, fontWeight: '800', color: colors.text, marginTop: 2 },
  priceUnit: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  version: { textAlign: 'center', fontSize: 12, color: colors.textFaint, marginTop: space.sm },
});
