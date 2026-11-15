import { pageProvider, type AIProvider } from './ai/provider';
import { emptyState, migrateV1, sanitizeState } from './core/storage';
import type { AppState } from './core/types';

/* ------------------------------------------------------------------ */
/* Browser storage (always available, but only on this device)         */
/* ------------------------------------------------------------------ */

const STATE_KEY = 'madriguera:state:v2';

function read(storage: 'local' | 'session', key: string): string | null {
  try {
    return (storage === 'local' ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
}

function write(storage: 'local' | 'session', key: string, value: string | null): void {
  try {
    const s = storage === 'local' ? localStorage : sessionStorage;
    if (value === null) s.removeItem(key);
    else s.setItem(key, value);
  } catch {
    /* storage blocked: the app keeps working in memory */
  }
}

function parse(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function loadLocalState(): AppState {
  const current = parse(read('local', STATE_KEY));
  if (current) return sanitizeState(current);
  const v1 = parse(read('local', 'madriguera:todos:v1'));
  if (v1) return migrateV1(v1, parse(read('local', 'madriguera:loot')));
  return emptyState();
}

export function saveLocalState(state: AppState): void {
  write('local', STATE_KEY, JSON.stringify(state));
}

/* ------------------------------------------------------------------ */
/* Settings that must never leave this device                          */
/* ------------------------------------------------------------------ */

const KEY_KEY = 'madriguera:apiKey';
const SPENT_KEY = 'madriguera:spent';

export interface KeySettings {
  apiKey: string;
  /** false = kept only until this tab closes. */
  remember: boolean;
}

export function loadKey(): KeySettings {
  const remembered = read('local', KEY_KEY);
  if (remembered) return { apiKey: remembered, remember: true };
  return { apiKey: read('session', KEY_KEY) ?? '', remember: false };
}

export function saveKey({ apiKey, remember }: KeySettings): void {
  write('local', KEY_KEY, remember && apiKey ? apiKey : null);
  write('session', KEY_KEY, !remember && apiKey ? apiKey : null);
}

export interface Spent {
  usd: number;
  calls: number;
}

export function loadSpent(): Spent {
  const v = parse(read('local', SPENT_KEY));
  if (typeof v === 'object' && v !== null && 'usd' in v && 'calls' in v) {
    return { usd: Number(v.usd) || 0, calls: Number(v.calls) || 0 };
  }
  return { usd: 0, calls: 0 };
}

export const saveSpent = (s: Spent): void => write('local', SPENT_KEY, JSON.stringify(s));

/* ------------------------------------------------------------------ */
/* claude.ai page runtime (only when the app is opened as an artifact) */
/* ------------------------------------------------------------------ */

interface DocRef {
  get(): Promise<{ exists: boolean; data(): Record<string, unknown> | undefined }>;
  set(data: Record<string, unknown>): Promise<void>;
}

interface ClaudeRuntime {
  use(name: 'sample'): Promise<Parameters<typeof pageProvider>[0] | null>;
  use(name: 'db'): Promise<{ doc(path: string): DocRef } | null>;
  use(name: 'user'): Promise<{ id(): Promise<string | null> } | null>;
  use(name: 'downloads'): Promise<{ save(req: { filename: string; data: string }): Promise<unknown> } | null>;
}

const runtime = (): ClaudeRuntime | null =>
  (window as unknown as { claude?: ClaudeRuntime }).claude ?? null;

export const isHostedPage = (): boolean => runtime() !== null;

export async function connectPageAI(): Promise<AIProvider | null> {
  try {
    const sample = await runtime()?.use('sample');
    return sample ? pageProvider(sample) : null;
  } catch {
    return null;
  }
}

export interface Cloud {
  load(): Promise<AppState | null>;
  save(state: AppState): Promise<void>;
}

/** Per-person storage on the user's Claude account: follows them across devices. */
export async function connectCloud(): Promise<Cloud | null> {
  try {
    const rt = runtime();
    if (!rt) return null;
    const [db, user] = await Promise.all([rt.use('db'), rt.use('user')]);
    const id = await user?.id();
    if (!db || !id) return null;
    const ref = db.doc(`data/users/${id}/state`);
    return {
      async load() {
        const snap = await ref.get();
        const data = snap.exists ? snap.data() : undefined;
        return data && typeof data.json === 'string' ? sanitizeState(parse(data.json)) : null;
      },
      async save(state) {
        // The timer is device-local: never sync a running clock.
        await ref.set({ json: JSON.stringify({ ...state, timer: null }), updatedAt: state.updatedAt });
      },
    };
  } catch {
    return null;
  }
}

/** Saves a text file: through the page runtime when hosted, a normal download otherwise. */
export async function saveFile(filename: string, text: string): Promise<boolean> {
  try {
    const downloads = await runtime()?.use('downloads');
    if (downloads) {
      await downloads.save({ filename, data: text });
      return true;
    }
  } catch {
    return false;
  }
  if (runtime()) return false;
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
