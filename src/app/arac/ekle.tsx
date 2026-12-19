import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Chips, Field, FieldLabel, FormScreen, Icon } from '@/components/ui';
import { fuelsFor, isElectricOnly, searchCatalog, yearOptions, type CatalogHit } from '@/lib/catalog';
import { confirm } from '@/lib/dialog';
import { formatNumber, isValidPlate, normalizePlate, parseNumber } from '@/lib/format';
import { FUEL_LABEL, KIND_LABEL, kindOf } from '@/lib/knowledge';
import { goBack } from '@/lib/nav';
import { useStore } from '@/lib/store';
import type { FuelType, VehicleKind } from '@/lib/types';
import { colors, radius, space } from '@/theme';

const KINDS: VehicleKind[] = ['otomobil', 'motosiklet'];

export default function VehicleForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, saveVehicle, deleteVehicle } = useStore();
  const existing = id ? data.vehicles.find((v) => v.id === id) : undefined;

  const [kind, setKind] = useState<VehicleKind>(kindOf(existing));
  const [query, setQuery] = useState('');
  const [manual, setManual] = useState(false);
  const [brand, setBrand] = useState(existing?.brand ?? '');
  const [model, setModel] = useState(existing?.model ?? '');
  const [bodyType, setBodyType] = useState(existing?.bodyType ?? '');
  const [year, setYear] = useState<number>(existing?.year ?? new Date().getFullYear());
  const [plate, setPlate] = useState(existing?.plate ?? '');
  const [km, setKm] = useState(existing ? String(existing.km) : '');
  const [fuelType, setFuelType] = useState<FuelType>(existing?.fuelType ?? 'benzin');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const results = useMemo(() => searchCatalog(query, kind).slice(0, query ? 30 : 8), [query, kind]);
  const isMoto = kind === 'motosiklet';
  const fuels = fuelsFor(kind);

  const chooseKind = (k: VehicleKind) => {
    if (k === kind) return;
    setKind(k);
    setBrand('');
    setModel('');
    setBodyType('');
    setQuery('');
    if (!fuelsFor(k).includes(fuelType)) setFuelType('benzin');
  };
  const selected = brand && model ? `${brand} ${model}` : '';

  const pick = (h: CatalogHit) => {
    setBrand(h.brand);
    setModel(h.model);
    setBodyType(h.body);
    if (isElectricOnly(h.brand, h.model)) setFuelType('elektrik');
    setErrors((e) => ({ ...e, model: '' }));
  };

  const save = () => {
    const e: Record<string, string> = {};
    const kmValue = parseNumber(km);
    if (!brand.trim() || !model.trim()) e.model = 'Listeden bir model seç ya da elle gir.';
    if (!isValidPlate(plate)) e.plate = 'Geçerli bir plaka gir (ör. 34 ABC 123).';
    else if (data.vehicles.some((v) => v.id !== existing?.id && v.plate === normalizePlate(plate)))
      e.plate = 'Bu plaka zaten kayıtlı.';
    if (kmValue === undefined || kmValue < 0 || kmValue > 2_000_000) e.km = 'Aracın güncel kilometresini gir.';
    else if (existing) {
      // Km, yakıt/bakım kayıtlarındaki en yüksek km'nin altına inemez; ama yanlış yazılmış km düzeltilebilsin diye
      // aracın kendi km'si (kayıtların üstündeyse) azaltılabilir
      const recordMax = Math.max(
        0,
        ...data.fuel.filter((r) => r.vehicleId === existing.id).map((r) => r.km),
        ...data.maintenance.filter((r) => r.vehicleId === existing.id).map((r) => r.km),
      );
      if (kmValue < recordMax) e.km = `Kayıtlarında ${formatNumber(recordMax)} km var; km bunun altına inemez. Yanlışsa önce o kaydı düzelt.`;
    }
    setErrors(e);
    if (Object.keys(e).length) return;

    saveVehicle({
      id: existing?.id,
      kind,
      brand: brand.trim(),
      model: model.trim(),
      bodyType,
      year,
      plate: normalizePlate(plate),
      km: Math.round(kmValue!),
      fuelType,
    });
    goBack();
  };

  const remove = async () => {
    if (!existing) return;
    const ok = await confirm(
      'Aracı sil',
      `${existing.brand} ${existing.model} ve bu araca ait tüm yakıt, bakım ve hatırlatıcı kayıtları silinecek. Bu işlem geri alınamaz.`,
    );
    if (ok) {
      deleteVehicle(existing.id);
      goBack();
    }
  };

  return (
    <FormScreen footer={<Button title={existing ? 'Değişiklikleri kaydet' : 'Aracı ekle'} icon="checkmark" onPress={save} />}>
      <Stack.Screen options={{ title: existing ? 'Aracı Düzenle' : 'Araç Ekle' }} />

      <FieldLabel>Araç türü</FieldLabel>
      <Chips
        options={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k], icon: k === 'motosiklet' ? 'mc:motorbike' : 'car-sport' }))}
        value={kind}
        onChange={chooseKind}
      />

      <FieldLabel>Marka ve model</FieldLabel>
      {selected && !manual ? (
        <Card style={st.selected}>
          <Icon name={isMoto ? 'mc:motorbike' : 'car-sport'} size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={st.selTitle}>{selected}</Text>
            {bodyType ? <Text style={st.selSub}>{bodyType}</Text> : null}
          </View>
          <Pressable
            onPress={() => {
              setBrand('');
              setModel('');
              setBodyType('');
            }}
            hitSlop={10}>
            <Text style={st.change}>Değiştir</Text>
          </Pressable>
        </Card>
      ) : manual ? (
        <View style={{ gap: space.md }}>
          <Field label="Marka" value={brand} onChangeText={setBrand} placeholder={isMoto ? 'ör. Honda' : 'ör. Fiat'} autoCapitalize="words" />
          <Field label="Model" value={model} onChangeText={setModel} placeholder={isMoto ? 'ör. PCX 125' : 'ör. Egea'} autoCapitalize="words" error={errors.model} />
          <Pressable
            onPress={() => {
              setManual(false);
              setBrand('');
              setModel('');
            }}>
            <Text style={st.change}>Model listesinden seç</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: space.sm }}>
          <Field label="" value={query} onChangeText={setQuery} placeholder={isMoto ? 'Marka veya model ara (ör. PCX, NMAX)' : 'Marka veya model ara (ör. Egea, Clio)'} autoCorrect={false} error={errors.model} />
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {results.length === 0 ? (
              <Text style={[st.selSub, { padding: space.lg }]}>Sonuç bulunamadı.</Text>
            ) : (
              results.map((h, i) => (
                <Pressable
                  key={`${h.brand}-${h.model}`}
                  onPress={() => pick(h)}
                  style={({ pressed }) => [st.result, i < results.length - 1 && st.resultBorder, pressed && { backgroundColor: colors.primarySoft }]}>
                  <Icon name={isMoto ? 'mc:motorbike' : 'car-outline'} size={18} color={colors.textMuted} />
                  <View style={{ flex: 1 }}>
                    <Text style={st.resultTitle}>
                      {h.brand} {h.model}
                    </Text>
                    <Text style={st.selSub}>{h.body}</Text>
                  </View>
                  <Icon name="chevron-forward" size={16} color={colors.textFaint} />
                </Pressable>
              ))
            )}
          </Card>
          <Pressable
            onPress={() => {
              setManual(true);
              setBodyType('');
            }}
            style={{ paddingVertical: 4 }}>
            <Text style={st.change}>{isMoto ? 'Motosikletim listede yok, elle gireceğim' : 'Aracım listede yok, elle gireceğim'}</Text>
          </Pressable>
        </View>
      )}

      <FieldLabel>Model yılı</FieldLabel>
      <Chips options={yearOptions().map((y) => ({ value: y, label: String(y) }))} value={year} onChange={setYear} scroll />

      <FieldLabel>Yakıt tipi</FieldLabel>
      <Chips options={fuels.map((f) => ({ value: f, label: FUEL_LABEL[f] }))} value={fuelType} onChange={setFuelType} />

      <Field
        label="Plaka"
        value={plate}
        onChangeText={setPlate}
        onBlur={() => isValidPlate(plate) && setPlate(normalizePlate(plate))}
        placeholder="34 ABC 123"
        autoCapitalize="characters"
        autoCorrect={false}
        error={errors.plate}
      />
      <Field
        label="Güncel kilometre"
        value={km}
        onChangeText={setKm}
        placeholder="ör. 85000"
        keyboardType="number-pad"
        suffix="km"
        maxLength={7}
        hint="Göstergedeki toplam km. Yakıt/bakım kayıtlarında otomatik güncellenir."
        error={errors.km}
      />

      {existing ? <Button title="Aracı sil" variant="danger" icon="trash-outline" onPress={remove} style={{ marginTop: space.lg }} /> : null}
    </FormScreen>
  );
}

const st = StyleSheet.create({
  selected: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  selTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  selSub: { fontSize: 13, color: colors.textMuted },
  change: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  result: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 12, borderRadius: radius.sm },
  resultBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  resultTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  error: { fontSize: 12, color: colors.danger, fontWeight: '600' },
});
