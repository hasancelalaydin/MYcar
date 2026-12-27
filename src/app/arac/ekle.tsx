import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Chips, Field, FieldLabel, FormScreen, Icon, VehicleAvatar } from '@/components/ui';
import { currentKm, highestRecordKm } from '@/lib/analytics';
import { findModel, fitToModel, fuelsFor, hasOlderYears, searchCatalog, yearOptions, type CatalogHit } from '@/lib/catalog';
import { confirm } from '@/lib/dialog';
import { deleteStoredImage, pickImage } from '@/lib/files';
import { formatNumber, isValidPlate, normalizePlate, parseNumber } from '@/lib/format';
import { FUEL_LABEL, KIND_LABEL, kindOf, vehicleIcon } from '@/lib/knowledge';
import { goBack } from '@/lib/nav';
import { useStore } from '@/lib/store';
import type { FuelType, VehicleKind } from '@/lib/types';
import { MAX_KM } from '@/lib/validation';
import { colors, radius, space } from '@/theme';

const KINDS: VehicleKind[] = ['otomobil', 'motosiklet'];

export default function VehicleForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, saveVehicle, deleteVehicle } = useStore();
  const existing = id ? data.vehicles.find((v) => v.id === id) : undefined;

  // Gösterilen km, kayıtlardan türeyen güncel km'dir
  const km0 = existing ? currentKm(existing, data) : undefined;
  const minKm = existing ? highestRecordKm(data, existing.id) : 0;

  const [query, setQuery] = useState('');
  const [manual, setManual] = useState(false);
  const [kind, setKind] = useState<VehicleKind>(kindOf(existing));
  const [photoUri, setPhotoUri] = useState(existing?.photoUri);
  const [brand, setBrand] = useState(existing?.brand ?? '');
  const [model, setModel] = useState(existing?.model ?? '');
  const [bodyType, setBodyType] = useState(existing?.bodyType ?? '');
  const [year, setYear] = useState<number>(existing?.year ?? new Date().getFullYear());
  const [plate, setPlate] = useState(existing?.plate ?? '');
  const [km, setKm] = useState(km0 !== undefined ? String(km0) : '');
  const [fuelType, setFuelType] = useState<FuelType>(existing?.fuelType ?? 'benzin');
  const [olderYears, setOlderYears] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const motorcycle = kind === 'motosiklet';
  const results = useMemo(() => searchCatalog(query, kind).slice(0, query ? 30 : 8), [query, kind]);
  const selected = brand && model ? `${brand} ${model}` : '';

  // Listeden seçilen modelde yalnızca o modelin yakıt, yıl ve kasa seçenekleri sunulur.
  // Elle girilen araçta sınır yoktur; kayıtlı aracın mevcut değeri ise düzeltilebilsin diye görünür kalır.
  const picked = useMemo(() => (manual ? undefined : findModel(brand, model, kind)), [manual, brand, model, kind]);
  const withCurrent = <T,>(options: T[], current: T) => (options.includes(current) ? options : [current, ...options]);
  const fuelOptions = withCurrent(picked?.fuels ?? fuelsFor(kind), fuelType);
  const yearChoices = withCurrent(yearOptions(picked, olderYears), year);
  const bodyOptions = picked && bodyType ? withCurrent(picked.bodies, bodyType) : (picked?.bodies ?? []);

  const chooseKind = (k: VehicleKind) => {
    if (k === kind) return;
    setKind(k);
    setBrand('');
    setModel('');
    setBodyType('');
    setQuery('');
    if (!fuelsFor(k).includes(fuelType)) setFuelType('benzin');
  };

  /** Henüz kaydedilmemiş bir seçim değiştirildiğinde dosyası bırakılmaz. */
  const dropPicked = () => {
    if (photoUri !== existing?.photoUri) deleteStoredImage(photoUri);
  };

  const choosePhoto = async () => {
    const uri = await pickImage({ square: true });
    if (!uri) return;
    dropPicked();
    setPhotoUri(uri);
  };

  const removePhoto = () => {
    dropPicked();
    setPhotoUri(undefined);
  };

  const pick = (h: CatalogHit) => {
    setBrand(h.brand);
    setModel(h.model);
    setBodyType(h.bodies[0] ?? '');
    const fitted = fitToModel(h, fuelType, year);
    setFuelType(fitted.fuelType);
    setYear(fitted.year);
    setOlderYears(false);
    setErrors((e) => ({ ...e, model: '' }));
  };

  const save = () => {
    const e: Record<string, string> = {};
    const kmValue = parseNumber(km);
    if (!brand.trim() || !model.trim()) e.model = 'Listeden bir model seç ya da elle gir.';
    if (!isValidPlate(plate)) e.plate = 'Geçerli bir plaka gir (ör. 34 ABC 123).';
    else if (data.vehicles.some((v) => v.id !== existing?.id && v.plate === normalizePlate(plate))) e.plate = 'Bu plaka zaten kayıtlı.';
    if (kmValue === undefined || kmValue < 0 || kmValue > MAX_KM) e.km = 'Aracın güncel kilometresini gir.';
    else if (kmValue < minKm) e.km = `Kayıtlarında ${formatNumber(minKm)} km var. Yanlışsa önce o kaydı düzelt.`;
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
      // Km'ye dokunulmadıysa başlangıç değeri korunur; böylece kayıt silinince km de geri düşer
      km: existing && kmValue === km0 ? existing.km : Math.round(kmValue!),
      fuelType,
      photoUri,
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

      <View style={st.photoBox}>
        <Pressable onPress={choosePhoto} accessibilityLabel="Araç fotoğrafı seç">
          <VehicleAvatar vehicle={{ kind, fuelType, photoUri }} size={104} />
          <View style={st.cameraBadge}>
            <Icon name="camera" size={16} color={colors.white} />
          </View>
        </Pressable>
        <View style={st.photoLinks}>
          <Pressable onPress={choosePhoto} hitSlop={8}>
            <Text style={st.change}>{photoUri ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'}</Text>
          </Pressable>
          {photoUri ? (
            <Pressable onPress={removePhoto} hitSlop={8}>
              <Text style={st.removePhoto}>Kaldır</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <FieldLabel>Araç türü</FieldLabel>
      <Chips
        options={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k], icon: vehicleIcon({ kind: k, fuelType: 'benzin' }) }))}
        value={kind}
        onChange={chooseKind}
      />

      <FieldLabel>Marka ve model</FieldLabel>
      {selected && !manual ? (
        <Card style={st.selected}>
          <Icon name={vehicleIcon({ kind, fuelType })} size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={st.selTitle}>{selected}</Text>
            {bodyType ? <Text style={st.selSub}>{bodyType}</Text> : null}
          </View>
          <Pressable
            onPress={() => {
              setBrand('');
              setModel('');
              setBodyType('');
              setQuery('');
            }}
            hitSlop={10}>
            <Text style={st.change}>Değiştir</Text>
          </Pressable>
        </Card>
      ) : manual ? (
        <View style={{ gap: space.md }}>
          <Field label="Marka" value={brand} onChangeText={setBrand} placeholder={motorcycle ? 'ör. Yamaha' : 'ör. Fiat'} autoCapitalize="words" />
          <Field label="Model" value={model} onChangeText={setModel} placeholder={motorcycle ? 'ör. NMAX 155' : 'ör. Egea'} autoCapitalize="words" error={errors.model} />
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
          <Field label="" value={query} onChangeText={setQuery} placeholder={motorcycle ? 'Marka veya model ara (ör. NMAX, PCX)' : 'Marka veya model ara (ör. Egea, Clio)'} autoCorrect={false} error={errors.model} />
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {results.length === 0 ? (
              <Text style={[st.selSub, { padding: space.lg }]}>Sonuç bulunamadı.</Text>
            ) : (
              results.map((h, i) => (
                <Pressable
                  key={`${h.brand}-${h.model}`}
                  onPress={() => pick(h)}
                  style={({ pressed }) => [st.result, i < results.length - 1 && st.resultBorder, pressed && { backgroundColor: colors.primarySoft }]}>
                  <Icon name={motorcycle ? 'mc:motorbike' : 'car-outline'} size={18} color={colors.textMuted} />
                  <View style={{ flex: 1 }}>
                    <Text style={st.resultTitle}>
                      {h.brand} {h.model}
                    </Text>
                    <Text style={st.selSub}>{[h.bodies[0], h.fuels.map((f) => FUEL_LABEL[f]).join(', ')].filter(Boolean).join(' · ')}</Text>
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
              setErrors((e) => ({ ...e, model: '' }));
            }}
            style={{ paddingVertical: 4 }}>
            <Text style={st.change}>{motorcycle ? 'Motosikletim listede yok, elle gireceğim' : 'Aracım listede yok, elle gireceğim'}</Text>
          </Pressable>
        </View>
      )}

      {bodyOptions.length > 1 ? (
        <>
          <FieldLabel>Kasa tipi</FieldLabel>
          <Chips options={bodyOptions.map((b) => ({ value: b, label: b }))} value={bodyType} onChange={setBodyType} />
        </>
      ) : null}

      <FieldLabel>Model yılı</FieldLabel>
      <Chips
        options={[...yearChoices.map((y) => ({ value: y, label: String(y) })), ...(hasOlderYears(picked) && !olderYears ? [{ value: 0, label: 'Daha eski' }] : [])]}
        value={year}
        onChange={(y) => (y ? setYear(y) : setOlderYears(true))}
        scroll
      />

      <FieldLabel>Yakıt tipi</FieldLabel>
      <Chips options={fuelOptions.map((f) => ({ value: f, label: FUEL_LABEL[f] }))} value={fuelType} onChange={setFuelType} />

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
  photoBox: { alignItems: 'center', gap: space.sm, marginBottom: space.xs },
  cameraBadge: { position: 'absolute', right: 0, bottom: 0, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.bg },
  photoLinks: { flexDirection: 'row', gap: space.lg },
  removePhoto: { color: colors.danger, fontWeight: '700', fontSize: 14 },
  selected: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  selTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  selSub: { fontSize: 13, color: colors.textMuted },
  change: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  result: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 12, borderRadius: radius.sm },
  resultBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  resultTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  error: { fontSize: 12, color: colors.danger, fontWeight: '600' },
});
