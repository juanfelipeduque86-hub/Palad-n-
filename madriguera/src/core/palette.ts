import type { ThemeId } from './types';

/** Single source of truth for colour. `main.tsx` writes these to CSS variables. */
export const BASE = {
  bg: '#0c100b',
  surface: '#141b12',
  elevated: '#1e2a1a',
  line: '#3d4f35',
  ink: '#eef2e6',
  muted: '#a9b3a0',
  onaccent: '#0c100b',
  danger: '#fca5a5',
  warn: '#fcd34d',
} as const;

export const ACCENTS: Record<ThemeId, string> = {
  musgo: '#84cc16',
  ambar: '#f59e0b',
  amatista: '#c084fc',
  rubi: '#fb7185',
  hielo: '#67e8f9',
  oro: '#facc15',
};

function channel(hex: string, i: number): number {
  const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  return 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
}

/** WCAG contrast ratio between two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
