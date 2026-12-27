import { Text, View } from 'react-native';

import { toISODate } from '@/lib/date';
import { colors } from '@/theme';

import { styles as ui } from './ui';

export type DateFieldProps = {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  hint?: string;
  minimumDate?: Date;
  maximumDate?: Date;
};

// Web önizlemesi için tarayıcının yerel tarih seçicisi
export function DateField({ label, value, onChange, hint, minimumDate, maximumDate }: DateFieldProps) {
  return (
    <View style={ui.field}>
      <Text style={ui.label}>{label}</Text>
      <View style={[ui.inputWrap, { minHeight: 48 }]}>
        <input
          type="date"
          value={value}
          min={minimumDate ? toISODate(minimumDate) : undefined}
          max={maximumDate ? toISODate(maximumDate) : undefined}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          style={{ flex: 1, border: 'none', outline: 'none', fontSize: 16, color: colors.text, background: 'transparent', minHeight: 46, fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }}
        />
      </View>
      {hint ? <Text style={ui.hint}>{hint}</Text> : null}
    </View>
  );
}
