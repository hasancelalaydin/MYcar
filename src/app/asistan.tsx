import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, Button, Card, Chips, EmptyState, Field, FormScreen, Icon, IconCircle, SectionTitle } from '@/components/ui';
import { VehicleSwitcher } from '@/components/VehicleSwitcher';
import { diagnose, type Diagnosis } from '@/lib/ai/diagnose';
import { URGENCY_LABEL, type Urgency } from '@/lib/ai/faults';
import { useStore } from '@/lib/store';
import { colors, radius, space } from '@/theme';

const EXAMPLES = ['Frenlerken gıcırtı sesi geliyor', 'Araç sabahları zor çalışıyor', 'Hararet göstergesi yükseliyor', 'Yüksek hızda direksiyon titriyor'];

const URGENCY_TONE: Record<Urgency, { fg: string; bg: string }> = {
  acil: { fg: colors.danger, bg: colors.dangerSoft },
  yakin: { fg: colors.warning, bg: colors.warningSoft },
  normal: { fg: colors.info, bg: colors.infoSoft },
};

const pct = (p: number) => `%${Math.round(p * 100)}`;

export default function AssistantScreen() {
  const { data, activeVehicle: vehicle } = useStore();
  const [text, setText] = useState('');
  const [asked, setAsked] = useState('');
  const [result, setResult] = useState<Diagnosis>();

  if (!vehicle) {
    return (
      <FormScreen>
        <EmptyState icon="car-sport" title="Önce aracını ekle" body="Asistan, aracının bilgilerini de hesaba katarak yorum yapar." action="Araç ekle" onAction={() => router.replace('/arac/ekle')} />
      </FormScreen>
    );
  }

  const run = (input = text) => {
    const q = input.trim();
    if (!q) return;
    setText(q);
    setAsked(q);
    setResult(diagnose(q, data, vehicle));
  };

  const top = result?.understood ? result.results[0] : undefined;

  return (
    <FormScreen>
      <VehicleSwitcher />

      <View style={st.hero}>
        <IconCircle name="sparkles" color={colors.white} bg="rgba(255,255,255,0.18)" size={44} />
        <View style={{ flex: 1 }}>
          <Text style={st.heroTitle}>Arıza asistanı</Text>
          <Text style={st.heroText}>Aracındaki belirtiyi kendi cümlenle yaz; olası nedeni ve ne yapman gerektiğini söyleyeyim.</Text>
        </View>
      </View>

      <Field
        label="Belirti"
        value={text}
        onChangeText={setText}
        placeholder="ör. Frenlerken gıcırtı sesi geliyor"
        multiline
        onSubmitEditing={() => run()}
        returnKeyType="search"
        blurOnSubmit
      />
      <Chips options={EXAMPLES.map((e) => ({ value: e, label: e }))} value={undefined} onChange={(e) => run(e)} scroll />
      <Button title="Analiz et" icon="sparkles" onPress={() => run()} disabled={!text.trim()} />

      {result && !result.understood ? (
        <Card style={st.row}>
          <Icon name="help-circle" size={22} color={colors.warning} />
          <Text style={[st.muted, { flex: 1 }]}>
            “{asked}” belirtisini tam anlayamadım. Sesin, kokunun veya uyarının nereden geldiğini ve ne zaman olduğunu yazarsan daha iyi
            tahmin ederim (ör. “frenlerken”, “soğukta ilk çalıştırınca”).
          </Text>
        </Card>
      ) : null}

      {top ? (
        <>
          <SectionTitle>En olası neden</SectionTitle>
          <Card style={{ gap: space.md }}>
            <View style={st.row}>
              <View style={{ flex: 1 }}>
                <Text style={st.title}>{top.fault.label}</Text>
                <Text style={st.muted}>{pct(top.probability)} olasılık</Text>
              </View>
              <Badge text={URGENCY_LABEL[top.fault.urgency]} fg={URGENCY_TONE[top.fault.urgency].fg} bg={URGENCY_TONE[top.fault.urgency].bg} />
            </View>
            <Bar value={top.probability} color={colors.primary} />
            <Text style={st.body}>{top.fault.advice}</Text>
            {top.reasons.length ? (
              <View style={st.reasons}>
                <Text style={st.reasonsTitle}>Aracının verilerine göre</Text>
                {top.reasons.map((r) => (
                  <View key={r} style={st.reasonRow}>
                    <Icon name="checkmark-circle" size={15} color={colors.primary} />
                    <Text style={[st.muted, { flex: 1, marginTop: 0 }]}>{r}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <Button
              title="Servis kaydı ekle"
              icon="construct"
              variant="secondary"
              onPress={() =>
                router.push({ pathname: '/bakim/ekle', params: { category: top.fault.category, title: top.fault.label, note: `Belirti: ${asked}` } })
              }
            />
          </Card>

          {result!.results.length > 1 ? (
            <>
              <SectionTitle>Diğer olasılıklar</SectionTitle>
              <Card style={{ gap: space.md }}>
                {result!.results.slice(1).map((r) => (
                  <View key={r.fault.id} style={{ gap: 6 }}>
                    <View style={st.row}>
                      <Text style={[st.body, { flex: 1, fontWeight: '600' }]}>{r.fault.label}</Text>
                      <Text style={st.muted}>{pct(r.probability)}</Text>
                    </View>
                    <Bar value={r.probability} color={colors.textFaint} />
                  </View>
                ))}
              </Card>
            </>
          ) : null}
        </>
      ) : null}

      <Text style={st.footnote}>
        Sonuç, uygulamanın içindeki makine öğrenmesi modelinin (Naive Bayes metin sınıflandırma) ön tahminidir; kesin teşhis için servise danış.
        Model telefonunda çalışır, yazdıkların hiçbir yere gönderilmez.
      </Text>
    </FormScreen>
  );
}

function Bar({ value, color }: { value: number; color: string }) {
  return (
    <View style={st.barBg}>
      <View style={[st.barFill, { width: `${Math.max(3, Math.round(value * 100))}%`, backgroundColor: color }]} />
    </View>
  );
}

const st = StyleSheet.create({
  hero: { flexDirection: 'row', gap: space.md, alignItems: 'center', backgroundColor: '#5B21B6', borderRadius: radius.xl, padding: space.lg },
  heroTitle: { color: colors.white, fontSize: 18, fontWeight: '800' },
  heroText: { color: 'rgba(255,255,255,0.85)', fontSize: 13, lineHeight: 19, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  muted: { fontSize: 13, color: colors.textMuted, lineHeight: 19, marginTop: 2 },
  reasons: { gap: 6, padding: space.md, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  reasonsTitle: { fontSize: 12, fontWeight: '700', color: colors.primary },
  reasonRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  barBg: { height: 8, borderRadius: 4, backgroundColor: colors.bg, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  footnote: { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
});
