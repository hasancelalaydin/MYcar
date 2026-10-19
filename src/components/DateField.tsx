import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { formatDateLong, parseISODate, toISODate } from '@/lib/date';
import { colors, radius, space } from '@/theme';

import { Button, Icon, styles as ui } from './ui';

export type DateFieldProps = {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  hint?: string;
  minimumDate?: Date;
  maximumDate?: Date;
};

export function DateField({ label, value, onChange, hint, minimumDate, maximumDate }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const [temp, setTemp] = useState(() => parseISODate(value));

  const openPicker = () => {
    const current = parseISODate(value);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        minimumDate,
        maximumDate,
        onValueChange: (_e, date) => onChange(toISODate(date)),
      });
      return;
    }
    setTemp(current);
    setOpen(true);
  };

  return (
    <View style={ui.field}>
      <Text style={ui.label}>{label}</Text>
      <Pressable onPress={openPicker} style={[ui.inputWrap, { minHeight: 48 }]} accessibilityRole="button">
        <Icon name="calendar-outline" size={18} color={colors.textMuted} />
        <Text style={s.value}>{formatDateLong(value)}</Text>
        <Icon name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>
      {hint ? <Text style={ui.hint}>{hint}</Text> : null}

      {Platform.OS === 'ios' ? (
        <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable style={s.backdrop} onPress={() => setOpen(false)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <Text style={s.sheetTitle}>{label}</Text>
              <DateTimePicker
                value={temp}
                mode="date"
                display="inline"
                locale="tr-TR"
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                onValueChange={(_e, date) => setTemp(date)}
              />
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button title="Vazgeç" variant="ghost" onPress={() => setOpen(false)} style={{ flex: 1 }} />
                <Button
                  title="Tamam"
                  onPress={() => {
                    onChange(toISODate(temp));
                    setOpen(false);
                  }}
                  style={{ flex: 1 }}
                />
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  value: { flex: 1, fontSize: 16, color: colors.text, marginLeft: space.sm },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: space.lg },
  sheet: { backgroundColor: colors.card, borderRadius: radius.xl, padding: space.lg, gap: space.md },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
});
