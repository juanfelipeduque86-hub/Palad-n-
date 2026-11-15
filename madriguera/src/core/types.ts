export interface Task {
  id: string;
  text: string;
  done: boolean;
  /** Steps visible (expanded) in the list. */
  open: boolean;
  /** Top-level only: pinned tasks go first in "Ahora". */
  pinned: boolean;
  /** Loot was already paid for this node; re-checking never pays twice. */
  rewarded: boolean;
  /** The user's own time guess for this step, in minutes. */
  guessMin: number | null;
  steps: Task[];
}

export interface TimerState {
  taskId: string;
  startedAt: number;
}

/** One finished step where we know both the guess and the real time. */
export interface TimeSample {
  guessMin: number;
  actualMin: number;
}

export type ThemeId = 'musgo' | 'ambar' | 'amatista' | 'rubi' | 'hielo' | 'oro';

export interface AppState {
  version: 2;
  updatedAt: number;
  tasks: Task[];
  loot: number;
  samples: TimeSample[];
  timer: TimerState | null;
  theme: ThemeId;
}
