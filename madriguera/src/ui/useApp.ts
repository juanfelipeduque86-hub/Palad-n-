import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { aiSplit } from '../ai/tools';
import { AIError, costOf, keyProvider, type AIProvider, type Usage } from '../ai/provider';
import { formatMinutes } from '../core/estimate';
import { rankFor } from '../core/ranks';
import { splitLocal } from '../core/split';
import { MAX_SAMPLES, exportState, importState } from '../core/storage';
import {
  ancestorTexts,
  countDone,
  findTask,
  newTask,
  removeTask,
  sendToBack,
  setSteps,
  sweepDone,
  toggleDone,
  updateTask,
} from '../core/tasks';
import type { AppState, ThemeId } from '../core/types';
import {
  connectCloud,
  connectPageAI,
  loadKey,
  loadLocalState,
  loadSpent,
  saveFile,
  saveKey,
  saveLocalState,
  saveSpent,
  type Cloud,
  type KeySettings,
  type Spent,
} from '../platform';

export interface Toast {
  id: number;
  text: string;
  kind: 'ok' | 'warn' | 'error';
  /** State to restore if the user presses "Deshacer". */
  undo: AppState | null;
}

export type SyncStatus = 'device' | 'syncing' | 'synced' | 'error';
export type AIStatus = 'checking' | 'page' | 'key' | 'none';

const TOAST_MS = 7000;

export function useApp() {
  const [state, setState] = useState<AppState>(loadLocalState);
  const stateRef = useRef(state);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const [level, setLevel] = useState(3);
  const [key, setKeyState] = useState<KeySettings>(loadKey);
  const [spent, setSpent] = useState<Spent>(loadSpent);
  const [pageAI, setPageAI] = useState<AIProvider | null | 'checking'>('checking');
  const [sync, setSync] = useState<SyncStatus>('device');
  const cloud = useRef<Cloud | null>(null);

  /* ---------------- toasts ---------------- */

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback(
    (text: string, kind: Toast['kind'] = 'ok', undo: AppState | null = null) => {
      toastId.current += 1;
      const id = toastId.current;
      setToasts((t) => [...t.slice(-2), { id, text, kind, undo }]);
      window.setTimeout(() => dismiss(id), TOAST_MS);
    },
    [dismiss],
  );

  /* ---------------- state ---------------- */

  /** The one way state changes: always from the latest state, always stamped. */
  const apply = useCallback((fn: (s: AppState) => AppState): AppState => {
    const prev = stateRef.current;
    const next = fn(prev);
    if (next === prev) return prev;
    const stamped = { ...next, updatedAt: Date.now() };
    stateRef.current = stamped;
    setState(stamped);
    // Older "Deshacer" buttons would also revert this change: retire them.
    setToasts((t) => (t.some((x) => x.undo) ? t.map((x) => ({ ...x, undo: null })) : t));
    return prev;
  }, []);

  const undo = useCallback(
    (t: Toast) => {
      if (!t.undo) return;
      const snapshot = t.undo;
      apply(() => snapshot);
      dismiss(t.id);
    },
    [apply, dismiss],
  );

  /* ---------------- persistence ---------------- */

  useEffect(() => {
    let alive = true;
    const atMount = stateRef.current;
    void connectPageAI().then((p) => alive && setPageAI(p));
    void connectCloud().then(async (c) => {
      if (!alive || !c) return;
      cloud.current = c;
      try {
        const remote = await c.load();
        if (!alive) return;
        if (remote && remote.updatedAt > atMount.updatedAt) {
          // Keep anything added on this device while the saved copy was loading.
          const known = new Set([...atMount.tasks, ...remote.tasks].map((t) => t.id));
          const fresh = stateRef.current.tasks.filter((t) => !known.has(t.id));
          const merged = {
            ...remote,
            tasks: [...fresh, ...remote.tasks],
            updatedAt: fresh.length > 0 ? Date.now() : remote.updatedAt,
            timer: stateRef.current.timer,
          };
          stateRef.current = merged;
          setState(merged);
        }
        setSync('synced');
      } catch {
        setSync('error');
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const saving = useRef(false);
  const dirty = useRef(false);
  const flush = useCallback(async () => {
    const c = cloud.current;
    if (!c || saving.current) return;
    saving.current = true;
    setSync('syncing');
    try {
      while (dirty.current) {
        dirty.current = false;
        await c.save(stateRef.current);
      }
      setSync('synced');
    } catch {
      setSync('error');
    } finally {
      saving.current = false;
    }
  }, []);

  const firstRender = useRef(true);
  useEffect(() => {
    saveLocalState(state);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    dirty.current = true;
    const id = window.setTimeout(() => void flush(), 1500);
    return () => window.clearTimeout(id);
  }, [state, flush]);

  /* ---------------- AI ---------------- */

  const ai = useMemo<AIProvider | null>(() => {
    if (pageAI !== 'checking' && pageAI) return pageAI;
    return key.apiKey ? keyProvider(key.apiKey) : null;
  }, [pageAI, key.apiKey]);

  const aiStatus: AIStatus = ai ? ai.kind : pageAI === 'checking' ? 'checking' : 'none';

  const onUsage = useCallback((u: Usage) => {
    setSpent((s) => {
      const next = { usd: s.usd + costOf(u), calls: s.calls + 1 };
      saveSpent(next);
      return next;
    });
  }, []);

  const setKey = useCallback((k: KeySettings) => {
    saveKey(k);
    setKeyState(k);
  }, []);

  /* ---------------- actions ---------------- */

  const addTask = useCallback(
    (text: string): string => {
      const task = newTask(text.trim());
      apply((s) => ({ ...s, tasks: [task, ...s.tasks] }));
      return task.id;
    },
    [apply],
  );

  const addMany = useCallback(
    (texts: string[]) => {
      const prev = apply((s) => ({ ...s, tasks: [...texts.map((t) => newTask(t)), ...s.tasks] }));
      toast(`${texts.length} tareas añadidas.`, 'ok', prev);
    },
    [apply, toast],
  );

  const split = useCallback(
    async (id: string): Promise<void> => {
      const s = stateRef.current;
      const task = findTask(s.tasks, id);
      if (!task || task.steps.length > 0) return;
      const context = ancestorTexts(s.tasks, id) ?? [];
      let steps: string[];
      let note: string | null = null;
      let generic = false;
      if (ai) {
        steps = await aiSplit(ai, task.text, context, level, onUsage);
      } else {
        const local = splitLocal(task.text, level, context.length > 0);
        steps = local.steps;
        generic = local.kind === null && context.length === 0;
        note = local.kind
          ? `Troceada como «${local.kind}». Puedes editar los pasos.`
          : 'No reconocí el tipo de tarea: te dejo un arranque general. Edita los pasos.';
      }
      const prev = apply((cur) => ({ ...cur, tasks: setSteps(cur.tasks, id, steps) }));
      toast(note ?? `Troceada en ${steps.length} pasos.`, generic ? 'warn' : 'ok', prev);
    },
    [ai, apply, level, onUsage, toast],
  );

  const toggle = useCallback(
    (id: string) => {
      const before = stateRef.current;
      const task = findTask(before.tasks, id);
      if (!task) return;
      const result = toggleDone(before.tasks, id);
      let samples = before.samples;
      let timer = before.timer;
      let timeNote = '';
      if (result.completed && timer?.taskId === id) {
        const actualMin = Math.max(0.1, (Date.now() - timer.startedAt) / 60000);
        timer = null;
        if (task.guessMin) {
          samples = [...samples, { guessMin: task.guessMin, actualMin }].slice(-MAX_SAMPLES);
          timeNote = ` Calculaste ${formatMinutes(task.guessMin)} y tardaste ${formatMinutes(actualMin)}.`;
        }
      }
      const loot = before.loot + result.gained;
      apply((s) => ({ ...s, tasks: result.tasks, loot, samples, timer }));
      if (!result.completed) return;
      const was = rankFor(before.loot).rank;
      const now = rankFor(loot).rank;
      const gain = result.gained > 0 ? `+${result.gained} de botín.` : 'Hecho.';
      if (now.min > was.min) {
        toast(`¡Subes a ${now.name}! Desbloqueas el color ${now.themeName}.${timeNote}`, 'ok', before);
      } else if (result.gained > 0 || timeNote) {
        toast(`${gain}${timeNote}`, 'ok', before);
      }
    },
    [apply, toast],
  );

  const remove = useCallback(
    (id: string) => {
      const prev = apply((s) => ({
        ...s,
        tasks: removeTask(s.tasks, id),
        timer: s.timer?.taskId === id ? null : s.timer,
      }));
      toast('Tarea borrada.', 'ok', prev);
    },
    [apply, toast],
  );

  const sweep = useCallback(() => {
    const n = countDone(stateRef.current.tasks);
    if (n === 0) {
      toast('No hay tareas completadas que barrer.', 'warn');
      return;
    }
    const prev = apply((s) => ({ ...s, tasks: sweepDone(s.tasks) }));
    toast('Completadas barridas.', 'ok', prev);
  }, [apply, toast]);

  const rename = useCallback(
    (id: string, text: string) => {
      const clean = text.trim();
      if (clean) apply((s) => ({ ...s, tasks: updateTask(s.tasks, id, (t) => ({ ...t, text: clean })) }));
    },
    [apply],
  );

  const patch = useCallback(
    (id: string, fn: (t: ReturnType<typeof newTask>) => ReturnType<typeof newTask>) =>
      apply((s) => ({ ...s, tasks: updateTask(s.tasks, id, fn) })),
    [apply],
  );

  const pin = useCallback((id: string) => patch(id, (t) => ({ ...t, pinned: !t.pinned })), [patch]);
  const toggleOpen = useCallback((id: string) => patch(id, (t) => ({ ...t, open: !t.open })), [patch]);
  const setGuess = useCallback(
    (id: string, min: number | null) => patch(id, (t) => ({ ...t, guessMin: min })),
    [patch],
  );

  const skip = useCallback(
    (topId: string) => {
      const prev = apply((s) => ({ ...s, tasks: sendToBack(s.tasks, topId), timer: null }));
      toast('Sin problema. Volverá más tarde.', 'ok', prev);
    },
    [apply, toast],
  );

  const startTimer = useCallback(
    (id: string) => apply((s) => ({ ...s, timer: { taskId: id, startedAt: Date.now() } })),
    [apply],
  );
  const stopTimer = useCallback(() => apply((s) => ({ ...s, timer: null })), [apply]);

  const setTheme = useCallback((theme: ThemeId) => apply((s) => ({ ...s, theme })), [apply]);

  const exportData = useCallback(async () => {
    const day = new Date().toISOString().slice(0, 10);
    const ok = await saveFile(`madriguera-goblin-${day}.json`, exportState(stateRef.current));
    toast(ok ? 'Copia de seguridad lista.' : 'No se pudo guardar la copia aquí.', ok ? 'ok' : 'error');
  }, [toast]);

  const importData = useCallback(
    (text: string) => {
      try {
        const next = importState(text);
        const prev = apply(() => next);
        toast('Copia restaurada.', 'ok', prev);
      } catch (err) {
        toast(err instanceof Error ? err.message : 'No se pudo leer el archivo.', 'error');
      }
    },
    [apply, toast],
  );

  /** Runs an AI-or-local action and turns failures into a readable toast. */
  const guard = useCallback(
    async (fn: () => Promise<void>): Promise<void> => {
      try {
        await fn();
      } catch (err) {
        toast(err instanceof AIError ? err.message : 'Algo falló. Inténtalo otra vez.', 'error');
        if (!(err instanceof AIError)) console.error(err);
      }
    },
    [toast],
  );

  return {
    state,
    toasts,
    dismiss,
    undo,
    toast,
    level,
    setLevel,
    ai,
    aiStatus,
    onUsage,
    key,
    setKey,
    spent,
    sync,
    guard,
    addTask,
    addMany,
    split,
    toggle,
    remove,
    sweep,
    rename,
    pin,
    toggleOpen,
    setGuess,
    skip,
    startTimer,
    stopTimer,
    setTheme,
    exportData,
    importData,
  };
}

export type App = ReturnType<typeof useApp>;
