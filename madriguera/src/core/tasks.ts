import type { Task } from './types';

export const PARENT_BONUS = 2;

export const makeId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export const newTask = (text: string, id: string = makeId()): Task => ({
  id,
  text,
  done: false,
  open: true,
  pinned: false,
  rewarded: false,
  guessMin: null,
  steps: [],
});

export function findTask(tasks: Task[], id: string): Task | null {
  for (const t of tasks) {
    if (t.id === id) return t;
    const inner = findTask(t.steps, id);
    if (inner) return inner;
  }
  return null;
}

/** Texts of the ancestors of `id`, outermost first (empty for top-level). */
export function ancestorTexts(tasks: Task[], id: string, trail: string[] = []): string[] | null {
  for (const t of tasks) {
    if (t.id === id) return trail;
    const inner = ancestorTexts(t.steps, id, [...trail, t.text]);
    if (inner) return inner;
  }
  return null;
}

export function updateTask(tasks: Task[], id: string, fn: (t: Task) => Task): Task[] {
  let changed = false;
  const next = tasks.map((t) => {
    if (t.id === id) {
      changed = true;
      return fn(t);
    }
    const steps = updateTask(t.steps, id, fn);
    if (steps !== t.steps) {
      changed = true;
      return { ...t, steps };
    }
    return t;
  });
  return changed ? next : tasks;
}

function setDoneDeep(task: Task, done: boolean): { task: Task; gained: number } {
  let gained = 0;
  const steps = task.steps.map((s) => {
    const r = setDoneDeep(s, done);
    gained += r.gained;
    return r.task;
  });
  const pays = done && !task.rewarded;
  if (pays) gained += 1;
  return { task: { ...task, done, rewarded: task.rewarded || done, steps }, gained };
}

/**
 * Checks or unchecks a task. Loot is paid once per node, ever: unchecking and
 * re-checking gives nothing. A parent whose steps are all done completes itself
 * and pays a bonus.
 */
export function toggleDone(tasks: Task[], id: string): { tasks: Task[]; gained: number; completed: boolean } {
  let gained = 0;
  let completed = false;
  const walk = (list: Task[]): { list: Task[]; hit: boolean } => {
    let hit = false;
    const next = list.map((t) => {
      if (t.id === id) {
        hit = true;
        completed = !t.done;
        const r = setDoneDeep(t, !t.done);
        gained += r.gained;
        return r.task;
      }
      const inner = walk(t.steps);
      if (!inner.hit) return t;
      hit = true;
      if (!completed) return { ...t, steps: inner.list, done: false };
      const allDone = inner.list.every((s) => s.done);
      if (allDone && !t.done) {
        if (!t.rewarded) gained += PARENT_BONUS;
        return { ...t, steps: inner.list, done: true, rewarded: true };
      }
      return { ...t, steps: inner.list };
    });
    return { list: hit ? next : list, hit };
  };
  return { tasks: walk(tasks).list, gained, completed };
}

export function removeTask(tasks: Task[], id: string): Task[] {
  const out: Task[] = [];
  let changed = false;
  for (const t of tasks) {
    if (t.id === id) {
      changed = true;
      continue;
    }
    const steps = removeTask(t.steps, id);
    if (steps !== t.steps) changed = true;
    out.push(steps === t.steps ? t : { ...t, steps });
  }
  return changed ? out : tasks;
}

export function sweepDone(tasks: Task[]): Task[] {
  return tasks.filter((t) => !t.done).map((t) => ({ ...t, steps: sweepDone(t.steps) }));
}

export const countDone = (tasks: Task[]): number =>
  tasks.reduce((n, t) => n + (t.done ? 1 : 0), 0);

/** Replaces a task's steps. Refuses if it already has steps (no duplicates). */
export function setSteps(tasks: Task[], id: string, texts: string[], idFor: () => string = makeId): Task[] {
  return updateTask(tasks, id, (t) =>
    t.steps.length > 0 ? t : { ...t, open: true, steps: texts.map((x) => newTask(x, idFor())) },
  );
}

/** Top-level order used by "Ahora": pinned first, then list order. */
export function focusOrder(tasks: Task[]): Task[] {
  return [...tasks.filter((t) => t.pinned), ...tasks.filter((t) => !t.pinned)];
}

export interface NextStep {
  top: Task;
  step: Task;
  /** How many leaf steps the top task has, and how many are done. */
  total: number;
  doneCount: number;
}

function leaves(t: Task): Task[] {
  return t.steps.length === 0 ? [t] : t.steps.flatMap(leaves);
}

/** The single thing to do now: first undone leaf of the first undone task. */
export function nextStep(tasks: Task[]): NextStep | null {
  const top = focusOrder(tasks).find((t) => !t.done);
  if (!top) return null;
  const all = leaves(top);
  const step = all.find((l) => !l.done) ?? top;
  return { top, step, total: all.length, doneCount: all.filter((l) => l.done).length };
}

/** "Ahora no": the task goes to the back of the queue, with no penalty. */
export function sendToBack(tasks: Task[], topId: string): Task[] {
  const t = tasks.find((x) => x.id === topId);
  if (!t) return tasks;
  return [...tasks.filter((x) => x.id !== topId), { ...t, pinned: false }];
}
