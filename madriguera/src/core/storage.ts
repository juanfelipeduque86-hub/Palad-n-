import { RANKS } from './ranks';
import { newTask } from './tasks';
import type { AppState, Task, ThemeId, TimeSample } from './types';

export const MAX_SAMPLES = 50;
const THEMES: readonly ThemeId[] = RANKS.map((r) => r.theme);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** A fresh state is stamped 0 so that any saved copy (cloud or file) always wins over it. */
export const emptyState = (now = 0): AppState => ({
  version: 2,
  updatedAt: now,
  tasks: [],
  loot: 0,
  samples: [],
  timer: null,
  theme: 'musgo',
});

function sanitizeTasks(v: unknown, depth = 0): Task[] {
  if (!Array.isArray(v) || depth > 8) return [];
  const out: Task[] = [];
  for (const raw of v) {
    if (!isRecord(raw) || typeof raw.text !== 'string' || !raw.text.trim()) continue;
    const base = newTask(raw.text.slice(0, 500), typeof raw.id === 'string' && raw.id ? raw.id : undefined);
    const done = raw.done === true;
    out.push({
      ...base,
      done,
      open: raw.open !== false,
      pinned: depth === 0 && raw.pinned === true,
      // v1 had no `rewarded`; a done task there was already paid.
      rewarded: typeof raw.rewarded === 'boolean' ? raw.rewarded : done,
      guessMin: typeof raw.guessMin === 'number' && raw.guessMin > 0 ? raw.guessMin : null,
      steps: sanitizeTasks(raw.steps, depth + 1),
    });
  }
  return out;
}

function sanitizeSamples(v: unknown): TimeSample[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter(isRecord)
    .map((s) => ({ guessMin: num(s.guessMin, 0), actualMin: num(s.actualMin, 0) }))
    .filter((s) => s.guessMin > 0 && s.actualMin > 0)
    .slice(-MAX_SAMPLES);
}

/** Accepts anything (old versions, hand-edited files) and returns a valid state. */
export function sanitizeState(v: unknown, now: number = Date.now()): AppState {
  if (!isRecord(v)) return emptyState();
  const timer =
    isRecord(v.timer) && typeof v.timer.taskId === 'string' && typeof v.timer.startedAt === 'number'
      ? { taskId: v.timer.taskId, startedAt: v.timer.startedAt }
      : null;
  return {
    version: 2,
    updatedAt: num(v.updatedAt, now),
    tasks: sanitizeTasks(v.tasks),
    loot: Math.max(0, Math.floor(num(v.loot, 0))),
    samples: sanitizeSamples(v.samples),
    timer,
    theme: THEMES.includes(v.theme as ThemeId) ? (v.theme as ThemeId) : 'musgo',
  };
}

/** The first version stored a bare task list and a loot counter. */
export function migrateV1(todos: unknown, loot: unknown, now: number = Date.now()): AppState {
  return sanitizeState({ tasks: todos, loot, updatedAt: now }, now);
}

const EXPORT_TAG = 'madriguera-goblin';

export function exportState(state: AppState, now: number = Date.now()): string {
  return JSON.stringify({ app: EXPORT_TAG, exportedAt: new Date(now).toISOString(), state }, null, 2);
}

export class ImportError extends Error {}

export function importState(text: string, now: number = Date.now()): AppState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ImportError('El archivo no es una copia válida.');
  }
  if (!isRecord(parsed) || parsed.app !== EXPORT_TAG || !isRecord(parsed.state)) {
    throw new ImportError('Ese archivo no es una copia de Madriguera Goblin.');
  }
  return { ...sanitizeState(parsed.state, now), updatedAt: now, timer: null };
}
