import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DateField } from '@/components/DateField';
import { Button, Card, Chips, EmptyState, Field, FieldLabel, FormScreen, Icon } from '@/components/ui';
import { currentKm } from '@/lib/analytics';
import { formatDate, todayISO } from '@/lib/date';
import { confirm } from '@/lib/dialog';
import { formatNumber, parseNumber } from '@/lib/format';
import { kindOf, suggestNextService, templateFor, templateForVehicle, templatesFor } from '@/lib/knowledge';
import { goBack } from '@/lib/nav';
import { useStore } from '@/lib/store';
import type { MaintenanceCategory } from '@/lib/types';
import { colors, space } from '@/theme';

export default function MaintenanceForm() {
  // category/title/note: arıza asistanından gelen ön doldurma
  const params = useLocalSearchParams<{ id?: string; category?: MaintenanceCategory; title?: string; note?: string }>();
  const id = params.id;
  const { data, activeVehicle, saveMaintenance, deleteMaintenance } = useStore();
  const existing = id ? data.maintenance.find((r) => r.id === id) : undefined;
  const vehicle = existing ? data.vehicles.find((v) => v.id === existing.vehicleId) : activeVehicle;

  const kind = kindOf(vehicle);
  const allowed = vehicle ? templatesFor(vehicle.fuelType, kind).map((t) => t.category) : [];
  const fromParam = params.category && allowed.includes(params.category) ? params.category : undefined;
  const firstCategory: MaintenanceCategory = fromParam ?? (vehicle?.fuelType === 'elektrik' ? 'periyodik' : 'yag');
  const [category, setCategory] = useState<MaintenanceCategory>(existing?.category ?? firstCategory);
  const [title, setTitle] = useState(existing?.title ?? params.title ?? templateFor(firstCategory).label);
  const [titleEdited, setTitleEdited] = useState(Boolean(existing || params.title));
  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [km, setKm] = useState(existing ? String(existing.km) : vehicle ? String(currentKm(vehicle, data)) : '');
  const [cost, setCost] = useState(existing ? String(existing.cost).replace('.', ',') : '');
  const [workshop, setWorkshop] = useState(existing?.workshop ?? '');
  const [note, setNote] = useState(existing?.note ?? params.note ?? '');
  // Sonraki bakım km'si: kullanıcı yazmadıkça önerilen değer gösterilir
  const [nextKmText, setNextKmText] = useState(existing?.nextKm ? String(existing.nextKm) : '');
  const [nextKmEdited, setNextKmEdited] = useState(Boolean(existing));
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!vehicle) {
    return (
      <FormScreen>
        <EmptyState icon="car-sport" title="Önce aracını ekle" body="Bakım kaydı bir araca bağlı tutulur." action="Araç ekle" onAction={() => router.replace('/arac/ekle')} />
      </FormScreen>
    );
  }

  const template = templateForVehicle(category, kind);
  const kmValue = parseNumber(km);
  const suggestion: { nextKm?: number; nextDate?: string } =
    kmValue !== undefined ? suggestNextService(category, date, kmValue, kind) : {};
  const nextKmShown = nextKmEdited ? nextKmText : suggestion.nextKm ? String(suggestion.nextKm) : '';

  const chooseCategory = (c: MaintenanceCategory) => {
    setCategory(c);
    if (!titleEdited) setTitle(templateFor(c).label);
  };

  const save = () => {
    const e: Record<string, string> = {};
    const costValue = parseNumber(cost);
    if (!title.trim()) e.title = 'Kısa bir açıklama yaz.';
    if (kmValue === undefined || kmValue < 0 || kmValue > 2_000_000) e.km = 'İşlem yapıldığındaki km’yi gir.';
    if (costValue === undefined || costValue < 0) e.cost = 'Tutarı gir (ücretsizse 0).';
    if (date > todayISO()) e.date = 'Gelecek tarihli kayıt eklenemez.';
    else if (date < `${vehicle.year - 1}-01-01`) e.date = `Tarih, aracın model yılından (${vehicle.year}) önce olamaz.`;
    const nextKmValue = nextKmShown.trim() ? parseNumber(nextKmShown) : undefined;
    if (nextKmShown.trim() && (nextKmValue === undefined || (kmValue !== undefined && nextKmValue <= kmValue)))
      e.nextKm = 'Sonraki bakım km’si şu anki km’den büyük olmalı.';
    if (kmValue !== undefined && !e.km) {
      // Km zamanla geriye gidemez: yakıt ve bakım kayıtlarıyla tutarlı olmalı
      const others = [
        ...data.fuel.filter((r) => r.vehicleId === vehicle.id),
        ...data.maintenance.filter((r) => r.vehicleId === vehicle.id && r.id !== existing?.id),
      ];
      const earlierHigher = others.find((r) => r.date < date && r.km > kmValue);
      const laterLower = others.find((r) => r.date > date && r.km < kmValue);
      if (earlierHigher) e.km = `${formatDate(earlierHigher.date)} tarihli kayıtta ${formatNumber(earlierHigher.km)} km var; km geriye gidemez.`;
      else if (laterLower) e.km = `${formatDate(laterLower.date)} tarihli kayıtta ${formatNumber(laterLower.km)} km var; tarihi veya km’yi kontrol et.`;
    }
    setErrors(e);
    if (Object.keys(e).length) return;

    saveMaintenance({
      id: existing?.id,
      vehicleId: vehicle.id,
      category,
      title: title.trim(),
      date,
      km: Math.round(kmValue!),
      cost: costValue!,
      workshop: workshop.trim() || undefined,
      note: note.trim() || undefined,
      nextKm: nextKmValue !== undefined ? Math.round(nextKmValue) : undefined,
      nextDate: undefined,
    });
    goBack();
  };

  const remove = async () => {
    if (!existing) return;
    if (await confirm('Kaydı sil', `"${existing.title}" kaydı silinecek.`)) {
      deleteMaintenance(existing.id);
      goBack();
    }
  };

  return (
    <FormScreen footer={<Button title="Kaydet" icon="checkmark" onPress={save} />}>
      <Stack.Screen options={{ title: existing ? 'Kaydı Düzenle' : 'Bakım / Onarım Ekle' }} />

      <FieldLabel>Ne yapıldı?</FieldLabel>
      <Chips
        options={templatesFor(vehicle.fuelType, kind).map((t) => ({ value: t.category, label: t.label, icon: t.icon }))}
        value={category}
        onChange={chooseCategory}
      />
      <Card style={st.tip}>
        <Icon name="bulb-outline" size={18} color={colors.info} />
        <Text style={st.tipText}>{template.tip}</Text>
      </Card>

      <Field
        label="Açıklama"
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          setTitleEdited(true);
        }}
        placeholder="ör. Motor yağı + yağ filtresi"
        error={errors.title}
      />
      <DateField label="Tarih" value={date} onChange={setDate} minimumDate={new Date(vehicle.year - 1, 0, 1)} maximumDate={new Date()} />
      {errors.date ? <Text style={st.error}>{errors.date}</Text> : null}
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Field label="Kilometre" value={km} onChangeText={setKm} keyboardType="number-pad" suffix="km" maxLength={7} error={errors.km} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Tutar" value={cost} onChangeText={setCost} keyboardType="decimal-pad" suffix="₺" placeholder="0" error={errors.cost} />
        </View>
      </View>
      <Field label="Servis / usta (isteğe bağlı)" value={workshop} onChangeText={setWorkshop} placeholder="ör. Yetkili servis" />
      <Field label="Not (isteğe bağlı)" value={note} onChangeText={setNote} placeholder="Değişen parçalar, garanti bilgisi…" multiline />

      <Field
        label="Sonraki bakım km’si (isteğe bağlı)"
        value={nextKmShown}
        onChangeText={(t) => {
          setNextKmText(t);
          setNextKmEdited(true);
        }}
        keyboardType="number-pad"
        suffix="km"
        maxLength={7}
        placeholder="ör. 95000"
        error={errors.nextKm}
        hint={
          suggestion.nextKm
            ? `Önerilen: ${formatNumber(suggestion.nextKm)} km. Bu km’ye yaklaşınca Bakım sekmesinde uyarı görürsün; boş bırakırsan hatırlatma olmaz.`
            : 'Bu km’ye yaklaşınca Bakım sekmesinde uyarı görürsün; boş bırakırsan hatırlatma olmaz.'
        }
      />

      {existing ? <Button title="Kaydı sil" variant="danger" icon="trash-outline" onPress={remove} style={{ marginTop: space.md }} /> : null}
    </FormScreen>
  );
}

const st = StyleSheet.create({
  tip: { flexDirection: 'row', gap: space.sm, backgroundColor: colors.infoSoft, padding: space.md, shadowOpacity: 0, elevation: 0 },
  tipText: { flex: 1, fontSize: 13, color: colors.text, lineHeight: 19 },
  error: { fontSize: 12, color: colors.danger, fontWeight: '600', marginTop: -6 },
});
