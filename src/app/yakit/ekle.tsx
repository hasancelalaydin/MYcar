import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DateField } from '@/components/DateField';
import { Button, EmptyState, Field, FormScreen, Icon } from '@/components/ui';
import { currentKm, lastFuelRecord } from '@/lib/analytics';
import { formatDate, todayISO } from '@/lib/date';
import { confirm, confirmKmJump } from '@/lib/dialog';
import { takePhoto } from '@/lib/files';
import { formatNumber, parseDecimal, parseNumber } from '@/lib/format';
import { FUEL_UNIT, priceKeyFor } from '@/lib/knowledge';
import { goBack } from '@/lib/nav';
import { useStore } from '@/lib/store';
import { MAX_KM, odometerError, suspiciousJumpFrom } from '@/lib/validation';
import { colors, radius, space } from '@/theme';

const fmt = (n: number, d = 2) => (Math.round(n * 10 ** d) / 10 ** d).toString().replace('.', ',');

export default function FuelForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, activeVehicle, saveFuel, deleteFuel } = useStore();
  const existing = id ? data.fuel.find((r) => r.id === id) : undefined;
  const vehicle = existing ? data.vehicles.find((v) => v.id === existing.vehicleId) : activeVehicle;

  const key = vehicle ? priceKeyFor(vehicle.fuelType) : undefined;
  // Elektrikte ortak fiyat olmadığından son şarjın birim fiyatı önerilir
  const defaultPrice = key ? data.settings.fuelPrices[key] : vehicle ? lastFuelRecord(data, vehicle.id)?.pricePerLiter : undefined;

  const [date, setDate] = useState(existing?.date ?? todayISO());
  // Yeni kayıtta km boş gelir (son km ipucu olarak gösterilir); dolu gelince kullanıcı güncellemeyi unutuyordu
  const [km, setKm] = useState(existing ? String(existing.km) : '');
  const knownKm = vehicle ? currentKm(vehicle, data) : 0;
  const [liters, setLiters] = useState(existing ? fmt(existing.liters) : '');
  const [price, setPrice] = useState(existing ? fmt(existing.pricePerLiter) : defaultPrice ? fmt(defaultPrice) : '');
  const [total, setTotal] = useState(existing ? fmt(existing.total) : '');
  // Elle yazılan tutar fişteki gerçek değerdir; miktar değişince ezilmez
  const [totalTyped, setTotalTyped] = useState(!!existing);
  const [receiptUri, setReceiptUri] = useState(existing?.receiptUri);
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!vehicle) {
    return (
      <FormScreen>
        <EmptyState icon="car-sport" title="Önce aracını ekle" body="Yakıt ve şarj kayıtları bir araca bağlı tutulur." action="Araç ekle" onAction={() => router.replace('/arac/ekle')} />
      </FormScreen>
    );
  }

  const unit = FUEL_UNIT[vehicle.fuelType];
  const electric = vehicle.fuelType === 'elektrik';

  // Tutar girilince miktar, miktar + birim fiyat girilince tutar otomatik hesaplanır
  const onLiters = (t: string) => {
    setLiters(t);
    const l = parseDecimal(t);
    const p = parseDecimal(price);
    const tot = parseNumber(total);
    if (l && tot && (totalTyped || !p)) setPrice(fmt(tot / l));
    else if (l !== undefined && p) setTotal(fmt(l * p));
  };
  const onPrice = (t: string) => {
    setPrice(t);
    const p = parseDecimal(t);
    const l = parseDecimal(liters);
    const tot = parseNumber(total);
    if (p && tot && (totalTyped || !l)) setLiters(fmt(tot / p));
    else if (p && l) setTotal(fmt(l * p));
  };
  const onTotal = (t: string) => {
    setTotal(t);
    const tot = parseNumber(t);
    setTotalTyped(!!tot);
    const p = parseDecimal(price);
    const l = parseDecimal(liters);
    if (tot !== undefined && p) setLiters(fmt(tot / p));
    else if (tot !== undefined && l) setPrice(fmt(tot / l));
  };

  const save = async () => {
    const e: Record<string, string> = {};
    const kmV = parseNumber(km);
    const lV = parseDecimal(liters);
    const pV = parseDecimal(price);
    const tV = parseNumber(total);
    if (kmV === undefined || kmV < 0 || kmV > MAX_KM) e.km = 'Göstergedeki km’yi gir.';
    if (!lV || lV <= 0 || lV > 200) e.liters = `Geçerli bir miktar gir (${unit}).`;
    if (!pV || pV <= 0 || pV > 500) e.price = 'Birim fiyatı gir.';
    if (tV === undefined || tV <= 0) e.total = 'Tutarı gir.';
    if (lV && pV && tV && Math.abs(lV * pV - tV) > Math.max(2, tV * 0.02)) e.total = `Miktar × birim fiyat = ${fmt(lV * pV)} ₺ ediyor; tutarı kontrol et.`;
    if (date > todayISO()) e.date = 'Gelecek tarihli kayıt eklenemez.';
    else if (date < `${vehicle.year - 1}-01-01`) e.date = `Tarih, aracın model yılından (${vehicle.year}) önce olamaz.`;
    if (kmV !== undefined && !e.km) {
      // Aynı km'de iki yakıt alımı tüketim hesabını bozar (aradaki mesafe 0 olur); genelde km güncellenmeden kaydedilmiştir
      const sameKm = data.fuel.find((r) => r.vehicleId === vehicle.id && r.id !== existing?.id && r.km === Math.round(kmV));
      const kmProblem = sameKm
        ? `${formatDate(sameKm.date)} tarihli ${electric ? 'şarjda' : 'yakıt alımında'} da ${formatNumber(sameKm.km)} km yazıyor. Göstergedeki güncel km’yi gir.`
        : odometerError(data, vehicle, date, kmV, existing?.id);
      if (kmProblem) e.km = kmProblem;
    }
    setErrors(e);
    if (Object.keys(e).length) return;

    const lastKm = suspiciousJumpFrom(data, vehicle, date, kmV!, existing?.id);
    if (lastKm !== undefined && !(await confirmKmJump(lastKm, kmV!))) return;

    saveFuel({
      id: existing?.id,
      vehicleId: vehicle.id,
      date,
      km: Math.round(kmV!),
      liters: lV!,
      pricePerLiter: pV!,
      total: tV!,
      fullTank: existing?.fullTank,
      station: existing?.station,
      receiptUri,
    });
    goBack();
  };

  const remove = async () => {
    if (!existing) return;
    if (await confirm('Kaydı sil', electric ? 'Bu şarj kaydı silinecek.' : 'Bu yakıt alımı silinecek.')) {
      deleteFuel(existing.id);
      goBack();
    }
  };

  return (
    <FormScreen footer={<Button title="Kaydet" icon="checkmark" onPress={save} />}>
      <Stack.Screen options={{ title: existing ? 'Kaydı Düzenle' : electric ? 'Şarj Ekle' : 'Yakıt Alımı Ekle' }} />

      <Field
        label="Tutar"
        value={total}
        onChangeText={onTotal}
        keyboardType="decimal-pad"
        suffix="₺"
        placeholder="0"
        autoFocus={!existing}
        error={errors.total}
        hint="Tutarı yazınca miktar otomatik hesaplanır."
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
        label="Kilometre"
        value={km}
        onChangeText={setKm}
        keyboardType="number-pad"
        suffix="km"
        maxLength={7}
        placeholder={knownKm ? String(knownKm) : 'ör. 85000'}
        error={errors.km}
        hint={`${electric ? 'Şarj ettiğin' : 'Yakıt aldığın'} andaki gösterge km’si.${!existing && knownKm ? ` Son kayıtlı: ${formatNumber(knownKm)} km.` : ''}`}
      />
      <DateField label="Tarih" value={date} onChange={setDate} minimumDate={new Date(vehicle.year - 1, 0, 1)} maximumDate={new Date()} />
      {errors.date ? <Text style={st.error}>{errors.date}</Text> : null}

      <Text style={st.label}>Fiş görseli (isteğe bağlı)</Text>
      {receiptUri ? (
        <View style={st.receiptWrap}>
          <Image source={{ uri: receiptUri }} style={st.receipt} contentFit="cover" />
          <Pressable style={st.removeImg} onPress={() => setReceiptUri(undefined)} hitSlop={8} accessibilityLabel="Fişi kaldır">
            <Icon name="close" size={18} color={colors.white} />
          </Pressable>
        </View>
      ) : (
        <Pressable style={st.upload} onPress={async () => setReceiptUri((await takePhoto()) ?? receiptUri)}>
          <Icon name="camera-outline" size={24} color={colors.primary} />
          <Text style={st.uploadText}>Fişin fotoğrafını çek</Text>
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
