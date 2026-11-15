import { Check, ChevronDown, ChevronUp, Flame, Hammer, Pencil, Pin, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Task } from '../core/types';
import { Button, Card, IconButton, ModeBadge, fieldClass, useBusy } from './kit';
import type { App } from './useApp';

function TaskRow({ app, task, depth }: { app: App; task: Task; depth: number }) {
  const [busy, run] = useBusy();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.text);
  const doneSteps = task.steps.filter((s) => s.done).length;

  const commitEdit = () => {
    app.rename(task.id, draft);
    setEditing(false);
  };

  return (
    <li className={depth === 0 ? 'rounded-2xl border border-line bg-surface p-3.5 sm:p-4' : 'pt-2'}>
      <div className="flex items-start gap-2">
        <button
          type="button"
          aria-pressed={task.done}
          aria-label={task.done ? `Marcar como pendiente: ${task.text}` : `Completar: ${task.text}`}
          onClick={() => app.toggle(task.id)}
          className={`mt-1.5 grid size-6 shrink-0 place-items-center rounded-lg border transition ${
            task.done ? 'border-accent bg-accent text-onaccent' : 'border-muted text-transparent hover:border-accent'
          }`}
        >
          <Check className="size-4" aria-hidden="true" />
        </button>

        {editing ? (
          <form
            className="min-w-0 flex-1"
            onSubmit={(e) => {
              e.preventDefault();
              commitEdit();
            }}
          >
            <label htmlFor={`edit-${task.id}`} className="sr-only">
              Editar texto de la tarea
            </label>
            <input
              id={`edit-${task.id}`}
              className={`${fieldClass} py-1.5`}
              value={draft}
              autoFocus
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setDraft(task.text);
                  setEditing(false);
                }
              }}
            />
          </form>
        ) : (
          <span
            className={`min-w-0 flex-1 py-1.5 text-sm leading-relaxed break-words ${
              task.done ? 'text-muted line-through' : depth === 0 ? 'font-medium text-ink' : 'text-ink'
            }`}
          >
            {task.text}
            {task.steps.length > 0 && (
              <span className="ml-2 text-xs tabular-nums text-muted">
                {doneSteps}/{task.steps.length}
              </span>
            )}
          </span>
        )}

        <div className="flex shrink-0 flex-wrap justify-end">
          {!task.done && task.steps.length === 0 && (
            <IconButton
              label={`Trocear: ${task.text}`}
              busy={busy}
              onClick={() => void run(() => app.guard(() => app.split(task.id)))}
            >
              <Hammer className="size-4" aria-hidden="true" />
            </IconButton>
          )}
          {depth === 0 && !task.done && (
            <IconButton
              label={task.pinned ? `Quitar prioridad: ${task.text}` : `Hacer primero: ${task.text}`}
              aria-pressed={task.pinned}
              className={task.pinned ? 'text-accent' : ''}
              onClick={() => app.pin(task.id)}
            >
              <Pin className="size-4" aria-hidden="true" />
            </IconButton>
          )}
          <IconButton
            label={`Editar: ${task.text}`}
            onClick={() => {
              setDraft(task.text);
              setEditing(true);
            }}
          >
            <Pencil className="size-4" aria-hidden="true" />
          </IconButton>
          {task.steps.length > 0 && (
            <IconButton
              label={task.open ? 'Ocultar pasos' : 'Mostrar pasos'}
              aria-expanded={task.open}
              onClick={() => app.toggleOpen(task.id)}
            >
              {task.open ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
            </IconButton>
          )}
          <IconButton label={`Borrar: ${task.text}`} onClick={() => app.remove(task.id)}>
            <Trash2 className="size-4" aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      {task.steps.length > 0 && task.open && (
        <ul className="ml-3 border-l border-line pl-3 sm:ml-8">
          {task.steps.map((s) => (
            <TaskRow key={s.id} app={app} task={s} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function Tasks({ app }: { app: App }) {
  const { state } = app;
  const [draft, setDraft] = useState('');
  const [busy, run] = useBusy();
  const pending = state.tasks.filter((t) => !t.done).length;

  const add = (andSplit: boolean) => {
    const text = draft.trim();
    if (!text) {
      app.toast('Escribe primero la tarea.', 'warn');
      return;
    }
    const id = app.addTask(text);
    setDraft('');
    if (andSplit) void run(() => app.guard(() => app.split(id)));
  };

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-2 text-xl font-bold text-ink">
              Tareas <ModeBadge ai={app.ai !== null} />
            </h2>
            <p className="mt-1 text-sm text-muted">
              Añade una tarea grande y pulsa el martillo: el Desmenuzador la parte en trozos pequeños.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-line bg-bg px-3 py-2">
            <label htmlFor="level" className="flex items-center gap-1 text-xs text-muted">
              <Flame className="size-4 text-danger" aria-hidden="true" /> Trozos
            </label>
            <input
              id="level"
              type="range"
              min={1}
              max={5}
              value={app.level}
              aria-valuetext={`nivel ${app.level} de 5: ${app.level <= 2 ? 'pocos y grandes' : app.level >= 4 ? 'muchos y pequeños' : 'intermedio'}`}
              onChange={(e) => app.setLevel(Number(e.target.value))}
              className="w-24 accent-(--accent)"
            />
            <span className="w-16 text-xs text-ink">{app.level <= 2 ? 'grandes' : app.level >= 4 ? 'diminutos' : 'medianos'}</span>
          </div>
        </div>

        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            add(false);
          }}
        >
          <label htmlFor="new-task" className="sr-only">
            Nueva tarea
          </label>
          <input
            id="new-task"
            className={fieldClass}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ej: limpiar la habitación, estudiar para el parcial…"
          />
          <div className="flex gap-2">
            <Button type="submit" className="flex-1" icon={<Plus className="size-4" aria-hidden="true" />}>
              Añadir
            </Button>
            <Button
              variant="primary"
              className="flex-1 whitespace-nowrap"
              busy={busy}
              icon={<Hammer className="size-4" aria-hidden="true" />}
              onClick={() => add(true)}
            >
              Añadir y trocear
            </Button>
          </div>
        </form>
      </Card>

      <div className="flex items-center justify-between px-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Pendientes ({pending})</h3>
        <Button variant="ghost" className="min-h-9 px-2 text-xs" onClick={app.sweep}>
          Barrer completadas
        </Button>
      </div>

      {state.tasks.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
          Aún no hay tareas. Añade la primera arriba.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {state.tasks.map((t) => (
            <TaskRow key={t.id} app={app} task={t} depth={0} />
          ))}
        </ul>
      )}
    </div>
  );
}
