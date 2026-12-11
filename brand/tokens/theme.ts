/**
 * TransVista Africa — Indigo & Sunrise theme for the mobile app.
 * Framework-agnostic TypeScript object. Works as-is for React Native / Expo
 * (StyleSheet, NativeWind, Tamagui, Restyle…). For Flutter or native, port
 * the same values (see tokens.json).
 */

export const colors = {
  // Brand
  indigo: '#1B2A5E',
  indigoDeep: '#131E45',
  indigoLight: '#34478A',
  sunrise: '#F28A2E',
  sunriseHover: '#E07A1F',
  sunriseText: '#A64B12', // orange used as TEXT on light backgrounds
  gold: '#E3B23C',        // rare accent, on indigo only
  ivory: '#F7F2E8',
  sand: '#EFE7D8',
  baobab: '#6E5D4E',

  // Neutrals
  white: '#FFFFFF',
  ink: '#1F2640',
  body: '#3E4558',
  muted: '#5B6273',
  border: '#E6DECF',

  // Feedback
  success: '#1F8A4C',
  warning: '#C98A0B',
  error: '#C0392B',
} as const;

/** Semantic roles — use these in components, not raw colors. */
export const theme = {
  background: colors.ivory,
  surface: colors.white,
  surfaceAlt: colors.sand,
  text: colors.ink,
  textBody: colors.body,
  textMuted: colors.muted,
  heading: colors.indigo,
  border: colors.border,

  primaryButtonBg: colors.sunrise,
  primaryButtonText: colors.indigoDeep, // NOT white — white on orange fails contrast
  secondaryButtonBg: colors.indigo,
  secondaryButtonText: colors.ivory,
  outlineButtonBorder: colors.indigo,
  outlineButtonText: colors.indigo,

  link: colors.sunriseText,
  eyebrowOnLight: colors.sunriseText,
  eyebrowOnDark: colors.gold,

  tabBarBg: colors.white,
  tabActive: colors.indigo,
  tabInactive: colors.muted,

  statusBarStyle: 'dark-content' as const, // use 'light-content' on indigo screens
  splashBackground: colors.indigo,
} as const;

export const fonts = {
  // Load with expo-font / react-native asset linking:
  // Fraunces_600SemiBold, Fraunces_500Medium, Geist_400Regular, Geist_500Medium, Geist_600SemiBold
  display: 'Fraunces_600SemiBold',
  displayMedium: 'Fraunces_500Medium',
  body: 'Geist_400Regular',
  bodyMedium: 'Geist_500Medium',
  bodySemibold: 'Geist_600SemiBold',
} as const;

export const type = {
  hero:     { fontFamily: fonts.display, fontSize: 32, lineHeight: 36 },
  title:    { fontFamily: fonts.display, fontSize: 28, lineHeight: 32 },
  h2:       { fontFamily: fonts.display, fontSize: 22, lineHeight: 28 },
  h3:       { fontFamily: fonts.display, fontSize: 19, lineHeight: 24 },
  body:     { fontFamily: fonts.body, fontSize: 15, lineHeight: 23 },
  bodyLg:   { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  label:    { fontFamily: fonts.bodySemibold, fontSize: 14, lineHeight: 20 },
  button:   { fontFamily: fonts.bodySemibold, fontSize: 16, lineHeight: 20 },
  caption:  { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  eyebrow:  { fontFamily: fonts.bodySemibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.6, textTransform: 'uppercase' as const },
} as const;

export const radius = { sm: 8, md: 12, lg: 18, xl: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const touchTarget = 44; // minimum tappable size in points

export default { colors, theme, fonts, type, radius, space, touchTarget };
