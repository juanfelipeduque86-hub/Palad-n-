import type { ThemeId } from './types';

export interface Rank {
  min: number;
  name: string;
  /** Colour theme unlocked on reaching this rank. */
  theme: ThemeId;
  themeName: string;
}

export const RANKS: readonly Rank[] = [
  { min: 0, name: 'Trasgo dormilón', theme: 'musgo', themeName: 'Musgo' },
  { min: 5, name: 'Goblin aprendiz', theme: 'ambar', themeName: 'Ámbar' },
  { min: 15, name: 'Goblin mañoso', theme: 'amatista', themeName: 'Amatista' },
  { min: 30, name: 'Saqueador', theme: 'rubi', themeName: 'Rubí' },
  { min: 60, name: 'Capitán de cuadrilla', theme: 'hielo', themeName: 'Hielo' },
  { min: 100, name: 'Rey de la madriguera', theme: 'oro', themeName: 'Oro' },
];

export interface RankInfo {
  rank: Rank;
  next: Rank | null;
  /** 0..1 progress towards `next` (1 when there is no next rank). */
  progress: number;
}

export function rankFor(loot: number): RankInfo {
  let index = 0;
  RANKS.forEach((r, i) => {
    if (loot >= r.min) index = i;
  });
  const rank = RANKS[index] ?? RANKS[0]!;
  const next = RANKS[index + 1] ?? null;
  const progress = next ? Math.min(1, (loot - rank.min) / (next.min - rank.min)) : 1;
  return { rank, next, progress };
}

export const unlockedThemes = (loot: number): ThemeId[] =>
  RANKS.filter((r) => loot >= r.min).map((r) => r.theme);
