export const colors = {
  // Flo-inspired warm coral/blush palette
  primary: '#FF5A79',
  primaryDark: '#E04362',
  primarySoft: '#FFF0F3',
  primaryLight: '#FFD6DF',

  // Cycle phase accents
  fertileTeal: '#2EC4B6',
  fertileSoft: '#E6F9F7',
  ovulationPurple: '#7B61FF',
  ovulationSoft: '#F1EEFF',
  lutealAmber: '#F59E0B',
  lutealSoft: '#FEF3C7',

  // Neutrals
  bg: '#FAFAFC',
  surface: '#FFFFFF',
  surfaceMuted: '#F3F4F6',
  border: '#E5E7EB',
  text: '#1F2937',
  textMuted: '#6B7280',
  textLight: '#9CA3AF',

  // Status
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
} as const;
