import { Coins, ListTodo, Settings as SettingsIcon, Target, Undo2, Wrench, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { ACCENTS } from './core/palette';
import { rankFor } from './core/ranks';
import { GoblinMark } from './ui/kit';
import { Now } from './ui/Now';
import { Settings } from './ui/Settings';
import { Tasks } from './ui/Tasks';
import { Tools } from './ui/Tools';
import { useApp } from './ui/useApp';

type TabId = 'now' | 'tasks' | 'tools';

const TABS: readonly { id: TabId; label: string; icon: ReactNode }[] = [
  { id: 'now', label: 'Ahora', icon: <Target className="size-4" aria-hidden="true" /> },
  { id: 'tasks', label: 'Tareas', icon: <ListTodo className="size-4" aria-hidden="true" /> },
  { id: 'tools', label: 'Herramientas', icon: <Wrench className="size-4" aria-hidden="true" /> },
];

const TOAST_STYLE = {
  ok: 'border-accent',
  warn: 'border-warn',
  error: 'border-danger',
} as const;

export default function App() {
  const app = useApp();
  const [tab, setTab] = useState<TabId>('now');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { rank } = rankFor(app.state.loot);

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', ACCENTS[app.state.theme]);
  }, [app.state.theme]);

  const onTabKey = (e: React.KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const move = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!move) return;
    const next = TABS[(i + move + TABS.length) % TABS.length];
    if (!next) return;
    setTab(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-[env(safe-area-inset-top,0px)] z-30 border-b border-line bg-surface">
        <div className="gutter mx-auto flex max-w-3xl items-center justify-between gap-3 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/20 text-accent">
              <GoblinMark className="size-8" />
            </span>
            <h1 className="truncate font-display text-2xl leading-none text-ink">Madriguera Goblin</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex min-h-10 items-center gap-2 rounded-xl border border-line bg-elevated px-3 text-sm text-ink hover:border-accent"
              aria-label={`Rango ${rank.name}, ${app.state.loot} de botín. Abrir ajustes`}
            >
              <Coins className="size-4 text-warn" aria-hidden="true" />
              <span className="tabular-nums">{app.state.loot}</span>
              <span className="hidden text-muted sm:inline">· {rank.name}</span>
              <SettingsIcon className="size-4 text-muted" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="gutter mx-auto max-w-3xl pb-3">
          <div role="tablist" aria-label="Secciones" className="grid grid-cols-3 gap-2" onKeyDown={onTabKey}>
            {TABS.map((t) => (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl border px-1 text-[13px] font-medium transition sm:gap-2 sm:text-sm ${
                  tab === t.id
                    ? 'border-accent bg-accent text-onaccent'
                    : 'border-line bg-elevated text-ink hover:border-accent'
                }`}
              >
                <span className="hidden min-[420px]:inline-flex">{t.icon}</span>
                <span className="truncate">{t.label}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      <main
        id={`panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className="gutter mx-auto w-full max-w-3xl flex-1 py-6"
      >
        {tab === 'now' && <Now app={app} onGoToTasks={() => setTab('tasks')} />}
        {tab === 'tasks' && <Tasks app={app} />}
        {tab === 'tools' && <Tools app={app} onGoToTasks={() => setTab('tasks')} />}
      </main>

      <footer className="gutter mx-auto w-full max-w-3xl pb-6 text-center text-xs text-muted">
        {app.aiStatus === 'none' && 'Modo básico, sin IA. '}
        {app.sync === 'synced' || app.sync === 'syncing'
          ? 'Datos guardados en tu cuenta de Claude.'
          : 'Datos guardados en este navegador.'}
      </footer>

      <div
        className="pointer-events-none fixed inset-x-0 bottom-[max(16px,env(safe-area-inset-bottom,0px))] z-40 flex flex-col items-center gap-2 px-4"
        role="status"
        aria-live="polite"
      >
        {app.toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl border bg-elevated px-3 py-2 text-sm text-ink shadow-lg sm:px-4 sm:py-3 ${TOAST_STYLE[t.kind]}`}
          >
            <span className="min-w-0 flex-1">{t.text}</span>
            {t.undo && (
              <button
                type="button"
                onClick={() => app.undo(t)}
                className="flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-line px-3 font-semibold hover:border-accent"
              >
                <Undo2 className="size-4" aria-hidden="true" /> Deshacer
              </button>
            )}
            <button type="button" aria-label="Cerrar aviso" onClick={() => app.dismiss(t.id)} className="shrink-0 text-muted hover:text-ink">
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <Settings app={app} open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
