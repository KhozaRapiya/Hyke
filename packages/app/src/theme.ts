/**
 * Hyke design tokens — dark-first palette with navy + blue-to-purple gradients.
 */

export const colors = {
  // Backgrounds
  bg:          '#0A0E1A',   // deep navy — page background
  surface:     '#141828',   // slightly lighter — card/sheet background
  surfaceHigh: '#1E2340',   // elevated surface — inputs, pills
  border:      '#2A3060',   // subtle border

  // Text
  text:        '#F0F4FF',   // near-white primary text
  textSub:     '#7B8DB0',   // subdued / placeholder
  textMuted:   '#4A5580',   // very muted

  // Brand gradient (use with expo-linear-gradient)
  gradStart:   '#3B82F6',   // blue
  gradEnd:     '#8B5CF6',   // purple

  // Semantic
  primary:     '#6366F1',   // indigo — primary CTA
  primaryDark: '#4F46E5',
  success:     '#10B981',
  warning:     '#F59E0B',
  error:       '#EF4444',

  // Overlay
  overlay:     'rgba(10, 14, 26, 0.72)',
};

export const spacing = {
  xs:  4,
  sm:  8,
  md:  16,
  lg:  24,
  xl:  32,
  xxl: 48,
};

export const radius = {
  sm:   8,
  md:   12,
  lg:   16,
  xl:   24,
  full: 9999,
};

export const font = {
  size: {
    xs:   11,
    sm:   13,
    base: 15,
    md:   17,
    lg:   20,
    xl:   24,
    xxl:  30,
    hero: 38,
  },
  weight: {
    regular: '400' as const,
    medium:  '500' as const,
    semibold:'600' as const,
    bold:    '700' as const,
  },
};

export const shadow = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
};
