import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DateField } from '@/components/DateField';
import { Button, EmptyState, Field, FormScreen, Icon } from '@/components/ui';
import { currentKm } from '@/lib/analytics';
import { formatDate, todayISO } from '@/lib/date';
import { confirm } from '@/lib/dialog';
import { pickImage } from '@/lib/files';
import { formatNumber, parseNumber } from '@/lib/format';
import { FUEL_UNIT, priceKeyFor } from '@/lib/knowledge';
import { goBack } from '@/lib/nav';
import { useStore } from '@/lib/store';
import { colors, radius, space } from '@/theme';

const fmt = (n: number, d = 2) => (Math.round(n * 10 ** d) / 10 ** d).toString().replace('.', ',');

export default function FuelForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, activeVehicle, saveFuel, deleteFuel } = useStore();
  const existing = id ? data.fuel.find((r) => r.id === id) : undefined;
  const vehicle = existing ? data.vehicles.find((v) => v.id === existing.vehicleId) : activeVehicle;

  const key = vehicle ? priceKeyFor(vehicle.fuelType) : undefined;
  const defaultPrice = key ? data.settings.fuelPrices[key] : undefined;

  const [date, setDate] = useState(existing?.date ?? todayISO());
  // Yeni kayıtta km boş gelir (son km ipucu olarak gösterilir); dolu gelince kullanıcı güncellemeyi unutuyordu
  const [km, setKm] = useState(existing ? String(existing.km) : '');
  const lastKm = vehicle ? currentKm(vehicle, data) : 0;
  const [liters, setLiters] = useState(existing ? fmt(existing.liters) : '');
  const [price, setPrice] = useState(existing ? fmt(existing.pricePerLiter) : defaultPrice ? fmt(defaultPrice) : '');
  const [total, setTotal] = useState(existing ? fmt(existing.total) : '');
  const [station, setStation] = useState(existing?.station ?? '');
  const [receiptUri, setReceiptUri] = useState(existing?.receiptUri);
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!vehicle) {
    return (
      <FormScreen>
        <EmptyState icon="car-sport" title="Önce aracını ekle" body="Yakıt kaydı bir araca bağlı tutulur." action="Araç ekle" onAction={() => router.replace('/arac/ekle')} />
      </FormScreen>
    );
  }

  const unit = FUEL_UNIT[vehicle.fuelType];
  const electric = vehicle.fuelType === 'elektrik';

  // Litre + birim fiyat girilince tutar, tutar girilince litre otomatik hesaplanır
  const onLiters = (t: string) => {
    setLiters(t);
    const l = parseNumber(t);
    const p = parseNumber(price);
    const tot = parseNumber(total);
    if (l !== undefined && p) setTotal(fmt(l * p));
    else if (l && tot) setPrice(fmt(tot / l));
  };
  const onPrice = (t: string) => {
    setPrice(t);
    const p = parseNumber(t);
    const l = parseNumber(liters);
    const tot = parseNumber(total);
    if (p && l !== undefined && l > 0) setTotal(fmt(l * p));
    else if (p && tot) setLiters(fmt(tot / p));
  };
  const onTotal = (t: string) => {
    setTotal(t);
    const tot = parseNumber(t);
    const p = parseNumber(price);
    const l = parseNumber(liters);
    if (tot !== undefined && p) setLiters(fmt(tot / p));
    else if (tot !== undefined && l) setPrice(fmt(tot / l));
  };

  const save = () => {
    const e: Record<string, string> = {};
    const kmV = parseNumber(km);
    const lV = parseNumber(liters);
    const pV = parseNumber(price);
    const tV = parseNumber(total);
    if (kmV === undefined || kmV < 0 || kmV > 2_000_000) e.km = 'Göstergedeki km’yi gir.';
    if (!lV || lV <= 0 || lV > 200) e.liters = `Geçerli bir miktar gir (${unit}).`;
    if (!pV || pV <= 0 || pV > 500) e.price = 'Birim fiyatı gir.';
    if (tV === undefined || tV <= 0) e.total = 'Toplam tutarı gir.';
    if (lV && pV && tV && Math.abs(lV * pV - tV) > Math.max(2, tV * 0.02)) e.total = `Miktar × birim fiyat = ${fmt(lV * pV)} ₺ ediyor; tutarı kontrol et.`;
    if (date > todayISO()) e.date = 'Gelecek tarihli kayıt eklenemez.';
    else if (date < `${vehicle.year - 1}-01-01`) e.date = `Tarih, aracın model yılından (${vehicle.year}) önce olamaz.`;
    if (kmV !== undefined && !e.km) {
      // Km zamanla geriye gidemez: yakıt ve bakım kayıtlarıyla tutarlı olmalı
      const others = [
        ...data.fuel.filter((r) => r.vehicleId === vehicle.id && r.id !== existing?.id),
        ...data.maintenance.filter((r) => r.vehicleId === vehicle.id),
      ];
      const earlierHigher = others.find((r) => r.date < date && r.km > kmV);
      const laterLower = others.find((r) => r.date > date && r.km < kmV);
      // Aynı km'de iki yakıt alımı tüketim hesabını bozar (aradaki mesafe 0 olur); genelde km güncellenmeden kaydedilmiştir
      const sameKm = data.fuel.find((r) => r.vehicleId === vehicle.id && r.id !== existing?.id && r.km === Math.round(kmV));
      if (sameKm) e.km = `${formatDate(sameKm.date)} tarihli yakıt alımında da ${formatNumber(sameKm.km)} km yazıyor. Göstergedeki güncel km’yi gir.`;
      else if (earlierHigher) e.km = `${formatDate(earlierHigher.date)} tarihli kayıtta ${formatNumber(earlierHigher.km)} km var; km geriye gidemez.`;
      else if (laterLower) e.km = `${formatDate(laterLower.date)} tarihli kayıtta ${formatNumber(laterLower.km)} km var; tarihi veya km’yi kontrol et.`;
    }
    setErrors(e);
    if (Object.keys(e).length) return;

    saveFuel({
      id: existing?.id,
      vehicleId: vehicle.id,
      date,
      km: Math.round(kmV!),
      liters: lV!,
      pricePerLiter: pV!,
      total: tV!,
      fullTank: true,
      station: station.trim() || undefined,
      receiptUri,
    });
    goBack();
  };

  const remove = async () => {
    if (!existing) return;
    if (await confirm('Kaydı sil', 'Bu yakıt alımı silinecek.')) {
      deleteFuel(existing.id);
      goBack();
    }
  };

  return (
    <FormScreen footer={<Button title="Kaydet" icon="checkmark" onPress={save} />}>
      <Stack.Screen options={{ title: existing ? 'Kaydı Düzenle' : electric ? 'Şarj Ekle' : 'Yakıt Alımı Ekle' }} />

      <DateField label="Tarih" value={date} onChange={setDate} minimumDate={new Date(vehicle.year - 1, 0, 1)} maximumDate={new Date()} />
      {errors.date ? <Text style={st.error}>{errors.date}</Text> : null}
      <Field
        label="Kilometre"
        value={km}
        onChangeText={setKm}
        keyboardType="number-pad"
        suffix="km"
        maxLength={7}
        placeholder={lastKm ? String(lastKm) : 'ör. 85000'}
        error={errors.km}
        hint={!existing && lastKm ? `Yakıt aldığın andaki gösterge km’si. Son kayıtlı: ${formatNumber(lastKm)} km.` : 'Yakıt aldığın andaki gösterge km’si.'}
      />

      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Field label="Miktar" value={liters} onChangeText={onLiters} keyboardType="decimal-pad" suffix={unit} placeholder="0" error={errors.liters} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Birim fiyat" value={price} onChangeText={onPrice} keyboardType="decimal-pad" suffix={`₺/${unit}`} placeholder="0" error={errors.price} />
        </View>
      </View>
      <Field
        label="Toplam tutar"
        value={total}
        onChangeText={onTotal}
        keyboardType="decimal-pad"
        suffix="₺"
        placeholder="0"
        error={errors.total}
        hint="Fişteki tutarı yazarsan miktar otomatik hesaplanır."
      />

      <Field label={electric ? 'Şarj istasyonu (isteğe bağlı)' : 'İstasyon (isteğe bağlı)'} value={station} onChangeText={setStation} placeholder={electric ? 'ör. ZES Kadıköy' : 'ör. Opet Kadıköy'} />

      <Text style={st.label}>Fiş görseli (isteğe bağlı)</Text>
      {receiptUri ? (
        <View style={st.receiptWrap}>
          <Image source={{ uri: receiptUri }} style={st.receipt} contentFit="cover" />
          <Pressable style={st.removeImg} onPress={() => setReceiptUri(undefined)} hitSlop={8} accessibilityLabel="Fişi kaldır">
            <Icon name="close" size={18} color={colors.white} />
          </Pressable>
        </View>
      ) : (
        <Pressable style={st.upload} onPress={async () => setReceiptUri((await pickImage()) ?? receiptUri)}>
          <Icon name="camera-outline" size={24} color={colors.primary} />
          <Text style={st.uploadText}>Fişin fotoğrafını ekle</Text>
        </Pressable>
      )}

      {existing ? <Button title="Kaydı sil" variant="danger" icon="trash-outline" onPress={remove} style={{ marginTop: space.md }} /> : null}
    </FormScreen>
  );
}

const st = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  error: { fontSize: 12, color: colors.danger, fontWeight: '600', marginTop: -6 },
  upload: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary, borderRadius: radius.lg, paddingVertical: space.xl, alignItems: 'center', gap: 6, backgroundColor: colors.primarySoft },
  uploadText: { color: colors.primary, fontWeight: '700' },
  receiptWrap: { borderRadius: radius.lg, overflow: 'hidden' },
  receipt: { width: '100%', height: 220, backgroundColor: colors.border },
  removeImg: { position: 'absolute', top: 10, right: 10, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(15,23,42,0.6)', alignItems: 'center', justifyContent: 'center' },
});
