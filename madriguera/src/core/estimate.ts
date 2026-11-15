import type { TimeSample } from './types';
import { plain } from './text';

export const DEFAULT_MULTIPLIER = 1.5;
export const MIN_SAMPLES = 3;

/**
 * How much longer things really take than the user guesses: the median of
 * actual/guess over their finished steps. Null until there is enough data.
 */
export function personalMultiplier(samples: readonly TimeSample[]): number | null {
  const ratios = samples
    .filter((s) => s.guessMin > 0 && s.actualMin > 0)
    .map((s) => s.actualMin / s.guessMin)
    .sort((a, b) => a - b);
  if (ratios.length < MIN_SAMPLES) return null;
  const mid = Math.floor(ratios.length / 2);
  const median = ratios.length % 2 === 1 ? ratios[mid]! : (ratios[mid - 1]! + ratios[mid]!) / 2;
  return Math.min(4, Math.max(0.5, Math.round(median * 10) / 10));
}

const BASES: readonly [RegExp, number][] = [
  [/\b(loza|platos|fregar)\b/, 20],
  [/\b(ducha\w*|banarme)\b/, 15],
  [/\b(supermercado|mercado|compra)\b/, 50],
  [/\b(correo|email|mensaje|llamar|llamada)\b/, 10],
  [/\b(limpi\w*|orden\w*)\b/, 40],
  [/\b(presentacion|informe|ensayo)\b/, 90],
  [/\b(estudi\w*|repas\w*)\b/, 50],
  [/\b(cocin\w*|cena|almuerzo)\b/, 35],
  [/\b(lavadora|ropa)\b/, 15],
];

export interface EstimatePart {
  label: string;
  minutes: number;
}

export interface Estimate {
  parts: EstimatePart[];
  total: number;
  note: string;
}

/**
 * Estimates without AI. Uses the user's guess if given, otherwise a typical
 * time for common chores. Returns null when it has nothing to go on.
 */
export function estimateLocal(
  activity: string,
  guessMin: number | null,
  multiplier: number | null,
): Estimate | null {
  const base = guessMin && guessMin > 0 ? guessMin : (BASES.find(([re]) => re.test(plain(activity)))?.[1] ?? null);
  if (base === null) return null;
  const mult = multiplier ?? DEFAULT_MULTIPLIER;
  const parts: EstimatePart[] = [
    { label: 'Arrancar (vencer la pereza)', minutes: Math.max(3, Math.round(base * 0.15)) },
    { label: 'Preparar lo necesario', minutes: Math.max(2, Math.round(base * 0.1)) },
    { label: 'La tarea en sí', minutes: Math.max(1, Math.round(base * mult)) },
    { label: 'Imprevistos y recoger', minutes: Math.max(3, Math.round(base * 0.15)) },
  ];
  const source = guessMin && guessMin > 0 ? `tu cálculo de ${guessMin} min` : `un tiempo típico de ${base} min`;
  const how = multiplier
    ? `multiplicado por ×${multiplier}, que es lo que tú sueles tardar de más según tus tareas cronometradas`
    : `multiplicado por ×${DEFAULT_MULTIPLIER}, lo habitual cuando se calcula a ojo`;
  return {
    parts,
    total: parts.reduce((n, p) => n + p.minutes, 0),
    note: `Parto de ${source}, ${how}, y sumo arranque, preparación e imprevistos.`,
  };
}

export function formatMinutes(min: number): string {
  const m = Math.max(1, Math.round(min));
  if (m < 60) return `${m} min`;
  const rest = m % 60;
  return `${Math.floor(m / 60)} h${rest ? ` ${rest} min` : ''}`;
}
