import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DateField } from '@/components/DateField';
import { Badge, Button, Card, Chips, EmptyState, Field, FieldLabel, FormScreen, Icon } from '@/components/ui';
import { addDays, addMonths, daysUntil, formatDateLong, parseISODate, relativeDays, todayISO } from '@/lib/date';
import { confirm } from '@/lib/dialog';
import { parseNumber } from '@/lib/format';
import { DOC_INFO, docDescription, DOC_ORDER, firstInspectionGuess, kindOf, nextMtvDeadline, suggestExpiry } from '@/lib/knowledge';
import { ensureNotificationPermission } from '@/lib/notifications';
import { goBack } from '@/lib/nav';
import { useStore } from '@/lib/store';
import type { DocType } from '@/lib/types';
import { colors, space, urgencyColor } from '@/theme';

type Mode = 'bitis' | 'baslangic';

const NOTE_PLACEHOLDER: Record<DocType, string> = {
  trafik: 'Poliçe no, acente telefonu…',
  kasko: 'Poliçe no, acente telefonu…',
  muayene: 'TÜVTÜRK istasyonu, randevu bilgisi…',
  mtv: 'Ödeme yeri, makbuz no…',
};

/** Bitiş tarihi bugünden en fazla bu kadar ay sonra olabilir (yanlış yıl girişini yakalar). */
const MAX_AHEAD_MONTHS: Record<DocType, number> = { trafik: 15, kasko: 15, muayene: 37, mtv: 13 };

/** Sıradaki iki MTV taksit son günü (31 Ocak / 31 Temmuz). */
function mtvOptions(): string[] {
  const first = nextMtvDeadline(todayISO());
  return [first, nextMtvDeadline(addDays(first, 1))];
}

function defaultExpiry(type: DocType): string {
  return type === 'mtv' ? mtvOptions()[0] : suggestExpiry(type, todayISO());
}

export default function DocForm() {
  const params = useLocalSearchParams<{ id?: string; type?: DocType }>();
  const { data, activeVehicle, saveDoc, deleteDoc } = useStore();

  const byId = params.id ? data.docs.find((d) => d.id === params.id) : undefined;
  const byType =
    !byId && params.type && activeVehicle
      ? data.docs.find((d) => d.vehicleId === activeVehicle.id && d.type === params.type)
      : undefined;
  const existing = byId ?? byType;
  const vehicle = existing ? data.vehicles.find((v) => v.id === existing.vehicleId) : activeVehicle;

  const initialType: DocType = existing?.type ?? (params.type && DOC_INFO[params.type] ? params.type : 'trafik');
  const [type, setType] = useState<DocType>(initialType);
  const [mode, setMode] = useState<Mode>(existing ? 'bitis' : 'baslangic');
  const [start, setStart] = useState(todayISO());
  const [expiry, setExpiry] = useState(existing?.expiryDate ?? defaultExpiry(initialType));
  const [company, setCompany] = useState(existing?.company ?? '');
  const [cost, setCost] = useState(existing?.cost ? String(existing.cost).replace('.', ',') : '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [error, setError] = useState('');
  // MTV yılda iki taksittir; her taksit ayrı hatırlatıcı olarak tutulur
  const mtvDocs = vehicle ? data.docs.filter((d) => d.vehicleId === vehicle.id && d.type === 'mtv') : [];
  const [mtvDates, setMtvDates] = useState<string[]>(mtvDocs.length ? mtvDocs.map((d) => d.expiryDate) : [mtvOptions()[0]]);

  if (!vehicle) {
    return (
      <FormScreen>
        <EmptyState icon="car-sport" title="Önce aracını ekle" body="Hatırlatıcılar bir araca bağlı tutulur." action="Araç ekle" onAction={() => router.replace('/arac/ekle')} />
      </FormScreen>
    );
  }

  const info = DOC_INFO[type];
  const isMtv = type === 'mtv';
  const isInsurance = type === 'trafik' || type === 'kasko';
  // Başlangıçtan hesaplama yalnızca sigorta/kaskoda var; muayene ve MTV'de doğrudan son tarih girilir
  const sortedMtv = [...mtvDates].sort();
  const finalExpiry = isMtv ? (sortedMtv[0] ?? mtvOptions()[0]) : isInsurance && mode === 'baslangic' ? suggestExpiry(type, start) : expiry;
  const n = daysUntil(finalExpiry);
  const u = urgencyColor(n);

  // Aynı türden kayıt varsa yenisini eklemek yerine onu güncelle
  const sameType = !existing ? data.docs.find((d) => d.vehicleId === vehicle.id && d.type === type) : undefined;
  const target = existing ?? sameType;

  const mtvChoices = [...new Set([...mtvOptions(), ...mtvDocs.map((d) => d.expiryDate)])].sort();
  const toggleMtv = (d: string) => {
    setError('');
    setMtvDates((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));
  };

  const chooseType = (t: DocType) => {
    setType(t);
    setError('');
    setMode('baslangic');
    setExpiry(defaultExpiry(t));
  };

  const save = async () => {
    if (isMtv) {
      if (mtvDates.length === 0) {
        setError('En az bir taksit seç.');
        return;
      }
      // İzin kayıttan önce istenir ki ilk hatırlatıcının bildirimi hemen kurulsun
      await ensureNotificationPermission().catch(() => false);
      for (const d of mtvDocs) if (!mtvDates.includes(d.expiryDate)) deleteDoc(d.id);
      for (const date of mtvDates) {
        const doc = mtvDocs.find((d) => d.expiryDate === date);
        saveDoc({
          id: doc?.id,
          vehicleId: vehicle.id,
          type: 'mtv',
          expiryDate: date,
          note: note.trim() || (existing ? undefined : doc?.note),
        });
      }
      goBack();
      return;
    }
    const costValue = parseNumber(cost);
    if (isInsurance && cost.trim() && (costValue === undefined || costValue < 0)) {
      setError('Poliçe tutarını rakamla gir (ör. 12.500).');
      return;
    }
    if (finalExpiry > addMonths(todayISO(), MAX_AHEAD_MONTHS[type])) {
      setError(`${info.label} ${info.validity} geçerlidir; bitiş tarihi bu kadar ileride olamaz. Yılı kontrol et.`);
      return;
    }
    // İzin kayıttan önce istenir ki ilk hatırlatıcının bildirimi hemen kurulsun
    await ensureNotificationPermission().catch(() => false);
    // Ekleme ekranından yenilenen kaydın boş bırakılan alanları eski değerini korur
    saveDoc({
      id: target?.id,
      vehicleId: vehicle.id,
      type,
      expiryDate: finalExpiry,
      company: isInsurance ? company.trim() || sameType?.company : undefined,
      cost: isInsurance ? costValue || sameType?.cost : undefined,
      note: note.trim() || sameType?.note,
    });
    goBack();
  };

  const remove = async () => {
    if (!existing) return;
    if (existing.type === 'mtv') {
      if (await confirm('Hatırlatıcıyı sil', 'Bu aracın tüm MTV taksit hatırlatıcıları silinecek.')) {
        mtvDocs.forEach((d) => deleteDoc(d.id));
        goBack();
      }
      return;
    }
    if (await confirm('Hatırlatıcıyı sil', `${DOC_INFO[existing.type].label} hatırlatıcısı silinecek.`)) {
      deleteDoc(existing.id);
      goBack();
    }
  };

  // Poliçe ileri tarihli başlayabilir (önceden yenileme)
  const startMax = parseISODate(addDays(todayISO(), 60));
  const expiryMax = parseISODate(addMonths(todayISO(), MAX_AHEAD_MONTHS[type]));
  const onExpiry = (d: string) => {
    setExpiry(d);
    setError('');
  };

  return (
    <FormScreen footer={<Button title="Kaydet" icon="checkmark" onPress={save} />}>
      <Stack.Screen options={{ title: existing ? info.label : 'Hatırlatıcı Ekle' }} />

      {!existing ? (
        <>
          <FieldLabel>Hangi işlem?</FieldLabel>
          <Chips options={DOC_ORDER.map((t) => ({ value: t, label: DOC_INFO[t].short, icon: DOC_INFO[t].icon }))} value={type} onChange={chooseType} />
        </>
      ) : null}

      <Card style={st.info}>
        <Icon name={info.icon} size={20} color={info.color} />
        <View style={{ flex: 1 }}>
          <Text style={st.infoTitle}>
            {info.label} · {info.validity}
          </Text>
          <Text style={st.infoText}>{docDescription(type, kindOf(vehicle))}</Text>
        </View>
      </Card>

      {isMtv ? (
        <>
          <FieldLabel>Hangi taksitleri hatırlatalım?</FieldLabel>
          <Chips options={mtvChoices.map((d) => ({ value: d, label: formatDateLong(d) }))} value={mtvDates} onChange={toggleMtv} />
          <Text style={st.hint}>İkisini birden seçebilirsin. Ödediğin taksitin seçimini kaldır.</Text>
        </>
      ) : type === 'muayene' ? (
        <DateField
          label="Muayene son tarihi"
          value={expiry}
          onChange={onExpiry}
          maximumDate={expiryMax}
          hint={`Ruhsatın arkasındaki son muayene kaşesinde yazar. Hiç muayene olmadıysa ${vehicle.year} model için ilk muayene yaklaşık ${formatDateLong(firstInspectionGuess(vehicle.year))}.`}
        />
      ) : (
        <>
          <FieldLabel>Tarihi nasıl gireceksin?</FieldLabel>
          <Chips
            options={[
              { value: 'baslangic' as Mode, label: 'Başlangıçtan hesapla' },
              { value: 'bitis' as Mode, label: 'Bitiş tarihini biliyorum' },
            ]}
            value={mode}
            onChange={(m) => {
              setMode(m);
              setError('');
            }}
          />
          {mode === 'baslangic' ? (
            <DateField
              label="Poliçe başlangıç tarihi"
              value={start}
              onChange={setStart}
              maximumDate={startMax}
              hint="Poliçende yazan başlangıç tarihi. Bitiş tarihi otomatik hesaplanır."
            />
          ) : (
            <DateField label="Poliçe bitiş tarihi" value={expiry} onChange={onExpiry} maximumDate={expiryMax} hint="Poliçende yazan bitiş tarihi." />
          )}
        </>
      )}

      <Card style={st.result}>
        <View style={{ flex: 1 }}>
          <Text style={st.resultLabel}>{isMtv ? 'Son ödeme günü' : 'Son geçerlilik günü'}</Text>
          <Text style={st.resultDate}>{formatDateLong(finalExpiry)}</Text>
        </View>
        <Badge text={n < 0 ? info.expiredBadge : relativeDays(finalExpiry)} fg={u.fg} bg={u.bg} />
      </Card>
      {error ? <Text style={st.error}>{error}</Text> : null}
      {sameType && !isMtv ? (
        <Text style={st.hint}>Bu araç için kayıtlı {info.label.toLocaleLowerCase('tr-TR')} hatırlatıcısı yeni tarihle güncellenecek.</Text>
      ) : null}

      {isInsurance ? <Field label="Sigorta şirketi (isteğe bağlı)" value={company} onChangeText={setCompany} placeholder="ör. Anadolu Sigorta" /> : null}
      {isInsurance ? (
        <Field label="Poliçe tutarı (isteğe bağlı)" value={cost} onChangeText={setCost} keyboardType="decimal-pad" suffix="₺" placeholder="0" />
      ) : null}
      <Field label="Not (isteğe bağlı)" value={note} onChangeText={setNote} placeholder={NOTE_PLACEHOLDER[type]} multiline />

      <Text style={st.footnote}>Bitiş tarihinden önce bildirim gönderilecek.</Text>

      {existing ? <Button title="Hatırlatıcıyı sil" variant="danger" icon="trash-outline" onPress={remove} style={{ marginTop: space.md }} /> : null}
    </FormScreen>
  );
}

const st = StyleSheet.create({
  info: { flexDirection: 'row', gap: space.md, backgroundColor: colors.bg, shadowOpacity: 0, elevation: 0, borderWidth: 1, borderColor: colors.border },
  infoTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  infoText: { fontSize: 13, color: colors.textMuted, lineHeight: 19, marginTop: 2 },
  result: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  resultLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  resultDate: { fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 2 },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  error: { fontSize: 13, color: colors.danger, fontWeight: '600', lineHeight: 18 },
  footnote: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
});
