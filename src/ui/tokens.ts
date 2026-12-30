/**
 * "First Light" design tokens.
 * Source: research/E-design.md §10 and docs/DECISIONS.md.
 * Rules: no blue or purple. Orange (primary) only for the one main action per
 * screen. Danger (red) only for stop / pain. Missed days never use red.
 */

export type ColorScheme = 'dark' | 'light';

export type Palette = {
  bg: string;
  surface: string;
  surfaceRaised: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  success: string;
  warning: string;
  danger: string;
  border: string;
  divider: string;
};

export const palettes: Record<ColorScheme, Palette> = {
  dark: {
    bg: '#121110',
    surface: '#1C1A18',
    surfaceRaised: '#262321',
    text: '#F5F1EA',
    textMuted: '#B3ACA3',
    primary: '#FF8A3D',
    onPrimary: '#1A0E05',
    success: '#5FD08A',
    warning: '#FFC857',
    danger: '#FF6B6B',
    border: '#7D766F',
    divider: '#3A3632',
  },
  light: {
    bg: '#FBF8F3',
    surface: '#FFFFFF',
    surfaceRaised: '#F1ECE4',
    text: '#1C1A17',
    textMuted: '#5E5850',
    primary: '#C2410C',
    onPrimary: '#FFFFFF',
    success: '#2F7D3A',
    warning: '#A15C00',
    danger: '#B42318',
    border: '#857E76',
    divider: '#E2DBD0',
  },
};

/** The workout player is always dark, in both modes. */
export const playerPalette = palettes.dark;

export const fonts = {
  display: 'BarlowCondensed_700Bold',
  displaySemi: 'BarlowCondensed_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
} as const;

/** Sizes in dp. Player numbers are sized for reading from ~2 m away. */
export const type = {
  timer: 160,
  repCount: 128,
  status: 64,
  display: 40,
  title: 28,
  headline: 22,
  body: 17,
  label: 15,
  caption: 13,
} as const;

export const space = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
} as const;

/**
 * Radius carries hierarchy: actions are pills (thumb-shaped), grouped settings are soft cards,
 * small marks are nearly square. Not one radius on everything.
 */
export const radius = { sm: 6, md: 12, lg: 16, pill: 999 } as const;

export const touch = {
  min: 48,
  button: 56,
  startButton: 64,
  playerControl: 72,
} as const;

export const motion = {
  instant: 100,
  short: 200,
  medium: 300,
  celebrate: 600,
  reducedMax: 200,
} as const;

export const iconSize = { default: 24, player: 32 } as const;
