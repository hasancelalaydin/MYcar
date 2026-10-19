export const colors = {
  primary: '#1D4ED8',
  primaryDark: '#1E3A8A',
  primarySoft: '#E8EEFC',
  accent: '#16A34A',
  accentSoft: '#E7F6EC',
  warning: '#EA580C',
  warningSoft: '#FDEFE5',
  danger: '#DC2626',
  dangerSoft: '#FDECEC',
  info: '#0891B2',
  infoSoft: '#E3F5F9',
  bg: '#F3F5F9',
  card: '#FFFFFF',
  text: '#0F172A',
  textMuted: '#64748B',
  textFaint: '#94A3B8',
  border: '#E2E8F0',
  white: '#FFFFFF',
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 22 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

export const shadow = {
  shadowColor: '#0F172A',
  shadowOpacity: 0.06,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
};

/** Kalan güne göre durum rengi */
export function urgencyColor(days: number): { fg: string; bg: string } {
  if (days < 0) return { fg: colors.danger, bg: colors.dangerSoft };
  if (days <= 7) return { fg: colors.danger, bg: colors.dangerSoft };
  if (days <= 30) return { fg: colors.warning, bg: colors.warningSoft };
  return { fg: colors.accent, bg: colors.accentSoft };
}
