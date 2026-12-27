import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { vehicleIcon, type VehicleProfile } from '@/lib/knowledge';
import { colors, radius, shadow, space } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type McIconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Ionicons adı veya "mc:" önekiyle MaterialCommunityIcons adı (ör. "mc:car-battery"). */
export function Icon({ name, size = 20, color = colors.text }: { name: string; size?: number; color?: string }) {
  if (name.startsWith('mc:')) return <MaterialCommunityIcons name={name.slice(3) as McIconName} size={size} color={color} />;
  return <Ionicons name={name as IconName} size={size} color={color} />;
}

/** Sekme ekranları için başlıklı, kaydırılabilir sayfa. */
export function TabScreen({
  title,
  subtitle,
  right,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.tabContent} keyboardShouldPersistTaps="handled">
        <View style={styles.tabHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.tabTitle}>{title}</Text>
            {subtitle ? <Text style={styles.tabSubtitle}>{subtitle}</Text> : null}
          </View>
          {right}
        </View>
        {children}
      </ScrollView>
      {footer}
    </SafeAreaView>
  );
}

/** Form ekranları: klavye açılınca içerik yukarı kayar, alt kısımda sabit kaydet butonu. */
export function FormScreen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <ScrollView
        contentContainerStyle={styles.formContent}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic">
        {children}
      </ScrollView>
      {footer ? (
        <SafeAreaView edges={['bottom']} style={styles.footer}>
          {footer}
        </SafeAreaView>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.card, style, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children, action, onAction }: { children: ReactNode; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  style,
  small,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: string;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const palette: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: colors.primary, fg: colors.white },
    secondary: { bg: colors.primarySoft, fg: colors.primary },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    ghost: { bg: 'transparent', fg: colors.primary, border: colors.border },
  };
  const p = palette[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: p.bg, borderColor: p.border ?? p.bg },
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={small ? 16 : 18} color={p.fg} /> : null}
          <Text style={[styles.buttonText, small && { fontSize: 14 }, { color: p.fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  error,
  suffix,
  onFocus,
  onBlur,
  onChangeText,
  ...props
}: TextInputProps & { label: string; hint?: string; error?: string; suffix?: string }) {
  const [focused, setFocused] = useState(false);
  // Sayı alanlarına harf yazılamasın (telefonda klavye zaten sayısal; bilgisayarda bu filtre korur).
  const kb = props.keyboardType;
  const onlyNumbers = kb === 'number-pad' || kb === 'numeric' || kb === 'decimal-pad';
  const allowed = kb === 'number-pad' ? /[^0-9]/g : /[^0-9.,]/g;
  // Ondalık alanlarda en fazla bir virgül olabilir ("12,5,3" gibi girişler engellenir)
  const clean = (t: string) => {
    const v = t.replace(allowed, '');
    const i = v.indexOf(',');
    return i < 0 ? v : v.slice(0, i + 1) + v.slice(i + 1).replace(/,/g, '');
  };
  const handleChange = onChangeText && onlyNumbers ? (t: string) => onChangeText(clean(t)) : onChangeText;
  // Aşırı uzun girişleri engelle (sayılarda 12, metinlerde 80, çok satırlı notlarda 500 karakter)
  const maxLength = props.maxLength ?? (onlyNumbers ? 12 : props.multiline ? 500 : 80);
  return (
    <View style={styles.field}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.inputWrap, focused && { borderColor: colors.primary }, error ? { borderColor: colors.danger } : null]}>
        <TextInput
          placeholderTextColor={colors.textFaint}
          style={styles.input}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          onChangeText={handleChange}
          {...props}
          maxLength={maxLength}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Chips<T extends string | number>({
  options,
  value,
  onChange,
  scroll,
}: {
  options: { value: T; label: string; icon?: string; image?: string }[];
  /** Dizi verilirse birden fazla seçim gösterilir */
  value: T | T[] | undefined;
  onChange: (v: T) => void;
  scroll?: boolean;
}) {
  const content = options.map((o) => {
    const active = Array.isArray(value) ? value.includes(o.value) : o.value === value;
    return (
      <Pressable
        key={String(o.value)}
        onPress={() => onChange(o.value)}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        style={[styles.chip, active && styles.chipActive]}>
        {o.image ? (
          <Image source={{ uri: o.image }} style={styles.chipImage} contentFit="cover" />
        ) : o.icon ? (
          <Icon name={o.icon} size={15} color={active ? colors.white : colors.textMuted} />
        ) : null}
        <Text style={[styles.chipText, active && { color: colors.white }]}>{o.label}</Text>
      </Pressable>
    );
  });
  if (scroll) {
    return (
      <HScroll>{content}</HScroll>
    );
  }
  return <View style={styles.chipWrap}>{content}</View>;
}

// Yatay kaydırılan liste. Bilgisayarda (web) fare tekerleği de yatay kaydırsın diye
// dikey tekerlek hareketini yatay kaydırmaya çeviriyoruz; telefonda parmakla kaydırma aynen çalışır.
function HScroll({ children }: { children: ReactNode }) {
  const ref = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = (ref.current as unknown as { getScrollableNode?: () => HTMLElement } | null)?.getScrollableNode?.();
    if (!node) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = node.scrollWidth - node.clientWidth;
      const atEdge = (e.deltaY < 0 && node.scrollLeft <= 0) || (e.deltaY > 0 && node.scrollLeft >= max - 1);
      if (max <= 0 || atEdge) return; // kenara gelince sayfa normal kaysın
      e.preventDefault();
      node.scrollLeft += e.deltaY;
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, []);
  return (
    <ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: space.sm, paddingRight: space.lg }}>
      {children}
    </ScrollView>
  );
}

export function Badge({ text, fg, bg }: { text: string; fg: string; bg: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{text}</Text>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: string;
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space.xl }}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={30} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {action && onAction ? <Button title={action} onPress={onAction} icon="add" style={{ marginTop: space.lg, alignSelf: 'stretch' }} /> : null}
    </Card>
  );
}

export function IconCircle({ name, color, bg, size = 40 }: { name: string; color: string; bg: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size * 0.5} color={color} />
    </View>
  );
}

/** Aracın profil fotoğrafı; fotoğraf yoksa türüne göre simge gösterilir. */
export function VehicleAvatar({
  vehicle,
  size = 46,
  color = colors.primary,
  bg = colors.primarySoft,
}: {
  vehicle: VehicleProfile & { photoUri?: string };
  size?: number;
  color?: string;
  bg?: string;
}) {
  if (vehicle.photoUri) {
    return (
      <Image
        source={{ uri: vehicle.photoUri }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg }}
        contentFit="cover"
        accessibilityLabel="Araç fotoğrafı"
      />
    );
  }
  return <IconCircle name={vehicleIcon(vehicle)} color={color} bg={bg} size={size} />;
}

export function Row({
  icon,
  iconColor = colors.primary,
  iconBg = colors.primarySoft,
  title,
  subtitle,
  right,
  onPress,
  last,
}: {
  icon?: string;
  iconColor?: string;
  iconBg?: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, !last && styles.rowBorder, pressed && onPress && { opacity: 0.7 }]}>
      {icon ? <IconCircle name={icon} color={iconColor} bg={iconBg} size={38} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.rowSubtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </Pressable>
  );
}

export function Fab({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.97 }] }]}>
      <Icon name="add" size={22} color={colors.white} />
      <Text style={styles.fabText}>{label}</Text>
    </Pressable>
  );
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
    </View>
  );
}

export function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={styles.toggleRow} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <View style={[styles.checkbox, value && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
        {value ? <Icon name="checkmark" size={16} color={colors.white} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  tabContent: { padding: space.lg, paddingBottom: 110, gap: space.md },
  formContent: { padding: space.lg, paddingBottom: 40, gap: space.md },
  tabHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: space.xs, gap: space.md },
  tabTitle: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  tabSubtitle: { fontSize: 14, color: colors.textMuted, marginTop: 2 },
  footer: { backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, ...shadow },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  sectionAction: { fontSize: 14, fontWeight: '600', color: colors.primary },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 50, paddingHorizontal: space.lg, borderRadius: radius.md, borderWidth: 1 },
  buttonSmall: { minHeight: 38, paddingHorizontal: space.md },
  buttonText: { fontSize: 16, fontWeight: '700' },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: space.md },
  input: { flex: 1, minWidth: 0, minHeight: 48, fontSize: 16, color: colors.text },
  suffix: { fontSize: 15, color: colors.textMuted, marginLeft: space.sm },
  hint: { fontSize: 12, color: colors.textMuted },
  error: { fontSize: 12, color: colors.danger, fontWeight: '600' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipImage: { width: 22, height: 22, borderRadius: 11, marginLeft: -6, marginVertical: -3 },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: space.md },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: colors.text, textAlign: 'center' },
  emptyBody: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rowTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  rowSubtitle: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  fab: { position: 'absolute', right: space.lg, bottom: space.lg, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, paddingHorizontal: 18, height: 52, borderRadius: 26, ...shadow, shadowOpacity: 0.2, elevation: 5 },
  fabText: { color: colors.white, fontWeight: '700', fontSize: 15 },
  statLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.text, marginTop: 2 },
  statSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  checkbox: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  toggleLabel: { fontSize: 15, fontWeight: '600', color: colors.text },
});
