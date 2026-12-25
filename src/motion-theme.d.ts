import type { MotionLevel } from './motion-button.js';

export type MotionPalette = 'neutral' | 'tonalSpot' | 'vibrant' | 'expressive' | 'monochrome' | 'fidelity' | 'content' | 'rainbow' | 'fruitSalad';
export interface MotionSeed { readonly light: string; readonly dark: string; }
/** Role names such as `primary` and `surfaceContainerHigh`, as hex colours. */
export type MotionScheme = Record<string, string>;
export const MOTION_SEEDS: readonly MotionSeed[];
export const MOTION_ICON_COLORS: readonly string[];
export const MOTION_VIBRANT_ICON_COLORS: readonly string[];
export const MOTION_PALETTES: readonly MotionPalette[];

/** Material's 2025 expressive colours for a hex seed. */
export function motionScheme(seed: string, options?: { dark?: boolean; palette?: MotionPalette }): Promise<MotionScheme>;
/** The best seeds in a picture. */
export function motionSeedsFrom(image: CanvasImageSource, count?: number): Promise<string[]>;
/** Puts a scheme on an element, or the page, as `--mat-sys-*` properties. */
export function applyMotionScheme(options?: { seed?: string | MotionSeed; palette?: MotionPalette; mode?: 'system' | 'light' | 'dark'; oled?: boolean; target?: HTMLElement }): Promise<{ light: MotionScheme; dark: MotionScheme }>;

export interface MotionThemeSettings {
  /** A colour, or a place in {@link MOTION_SEEDS}. */
  seed: string | number;
  mode: 'system' | 'light' | 'dark';
  palette: MotionPalette;
  level: MotionLevel;
  visualStyle: 'expressive' | 'balanced' | 'simple';
  density: string;
  oled: boolean;
}
/** The page's theme, kept between visits. Dispatches `change`. */
export const motionTheme: EventTarget & {
  readonly settings: MotionThemeSettings;
  start(first?: Partial<MotionThemeSettings>, options?: { key?: string }): Promise<void>;
  set(changes: Partial<MotionThemeSettings>): Promise<void>;
};
