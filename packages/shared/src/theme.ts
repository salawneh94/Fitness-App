/**
 * Locked In's dark-navy/electric-cyan/gold palette, shared between the web app
 * (apps/web/src/index.css) and the mobile app (which has no CSS custom
 * properties, so these are plain values consumed directly or via NativeWind
 * arbitrary-value classes like `bg-[${colors.background}]`).
 */
const classic = {
  background: '#0a0e17',
  chartSurface: '#141b2c',
  /** chartSurface, always opaque — for strokes and anything drawn over itself. */
  surfaceSolid: '#141b2c',
  /** The workout player's full-screen backdrop. */
  stage: '#000000',

  textPrimary: '#f2f5fa',
  textSecondary: '#aab4c8',
  textMuted: '#8a95ab',

  gridline: '#2a3854',
  baseline: '#3a4a6b',

  // Chart series colors — validated categorical palette, never repurposed as
  // brand/decorative colors. The same in every theme, so data reads the same.
  series1: '#3987e5', // blue
  series2: '#eb6834', // orange
  series3: '#1baf7a', // aqua
  series4: '#eda100', // yellow

  statusGood: '#22c55e',
  statusWarning: '#fbbf24',
  statusSerious: '#f0975e',
  statusCritical: '#ef4444',

  // Brand accents — decorative UI (buttons, rings, badges, logo) only, never
  // used for chart series/status.
  brandPrimary: '#22d3ee',
  /** Filled buttons: white text sits on it. */
  brandPrimaryDark: '#0e7490',
  /** The second accent: gradients and highlights. */
  brandSecondary: '#0e7490',
  brandLime: '#fbbf24',
  brandLimeDark: '#b45309',
  gradientStart: '#22d3ee',
  gradientEnd: '#0e7490',
  /** The body figure: its silhouette, and a muscle not worked. */
  bodyBase: '#1c2740',
  bodyIdle: '#26344f',
};

export type ThemeColors = typeof classic;
export type ThemeName = 'classic' | 'ember' | 'aurora';

/** Hype and heat: warm black, fire gradients. */
const ember: ThemeColors = {
  ...classic,
  background: '#0e0b0a',
  chartSurface: '#1a1412',
  surfaceSolid: '#1a1412',
  stage: '#0a0706',
  textPrimary: '#fff4ec',
  textSecondary: '#dcc5b8',
  textMuted: '#a68b7c',
  gridline: '#36251f',
  baseline: '#4a352d',
  brandPrimary: '#ff7a3d',
  brandPrimaryDark: '#e2491a',
  brandSecondary: '#ff2d6f',
  brandLime: '#ffc145',
  brandLimeDark: '#b45309',
  gradientStart: '#ff5a1f',
  gradientEnd: '#ff2d6f',
  bodyBase: '#2a1d18',
  bodyIdle: '#3b2a23',
};

/** Focused calm: a night sky, slow light behind frosted cards. */
const aurora: ThemeColors = {
  ...classic,
  background: '#070a18',
  // Frosted: the drifting light shows through the cards.
  chartSurface: 'rgba(24,30,62,0.72)',
  surfaceSolid: '#151a36',
  stage: '#05070f',
  textPrimary: '#eef3ff',
  textSecondary: '#b9c3e6',
  textMuted: '#8a95bd',
  gridline: '#28305a',
  baseline: '#38427a',
  brandPrimary: '#4de8ff',
  brandPrimaryDark: '#6352f0',
  brandSecondary: '#8b7bff',
  brandLime: '#5cffb0',
  brandLimeDark: '#1f9d63',
  gradientStart: '#4de8ff',
  gradientEnd: '#8b7bff',
  bodyBase: '#1a2048',
  bodyIdle: '#262e60',
};

export const THEMES: Record<ThemeName, ThemeColors> = { classic, ember, aurora };

/** What someone sees until they choose. Changing it? Redraw the icons too: scripts/build-icons.mjs. */
export const DEFAULT_THEME: ThemeName = 'ember';

export const THEME_LABELS: Record<ThemeName, { label: string; note: string }> = {
  classic: { label: 'Classic', note: 'Navy and electric cyan.' },
  ember: { label: 'Ember', note: 'Warm black and fire — loud and hyped.' },
  aurora: { label: 'Aurora', note: 'Night sky and soft moving light — calm and focused.' },
};

/**
 * The palette in use. One object, swapped in place by applyTheme, so every `colors.x` read at
 * render time picks up the theme — the app re-renders the tree when it changes. Values captured
 * once at import (a module-level `const X = colors.y`) would miss a switch: read colors in render.
 */
export const colors: ThemeColors = { ...THEMES[DEFAULT_THEME] };

let current: ThemeName = DEFAULT_THEME;

export function applyTheme(name: ThemeName): boolean {
  if (name === current || !THEMES[name]) return false;
  Object.assign(colors, THEMES[name]);
  current = name;
  return true;
}

export function currentTheme(): ThemeName {
  return current;
}

/** A colour at some opacity — the brand colour by default: tint(0.12) for a selected chip's fill. */
export function tint(alpha: number, color: string = colors.brandPrimary): string {
  const hex = color.replace('#', '');
  if (hex.length !== 6) return color;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${alpha})`;
}


