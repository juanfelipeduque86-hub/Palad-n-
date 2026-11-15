import { Check, Hammer, Play, SkipForward, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatMinutes } from '../core/estimate';
import { nextStep } from '../core/tasks';
import { Button, Card, fieldClass, useBusy } from './kit';
import type { App } from './useApp';

const GUESSES = [2, 5, 10, 15, 30];

function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function useTick(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

/** One step, no deciding: the app picks what to do next. */
export function Now({ app, onGoToTasks }: { app: App; onGoToTasks: () => void }) {
  const { state } = app;
  const next = nextStep(state.tasks);
  const [draft, setDraft] = useState('');
  const [busy, run] = useBusy();
  const running = next !== null && state.timer?.taskId === next.step.id;
  const now = useTick(running);

  const addFirst = () => {
    const text = draft.trim();
    if (!text) return;
    const id = app.addTask(text);
    setDraft('');
    void run(() => app.guard(() => app.split(id)));
  };

  if (!next) {
    return (
      <Card className="text-center">
        <h2 className="font-display text-3xl text-ink">La madriguera está despejada</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          No tienes nada pendiente. Escribe eso que llevas días esquivando y te lo devuelvo en trozos pequeños, de
          uno en uno.
        </p>
        <form
          className="mx-auto mt-5 flex max-w-lg flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            addFirst();
          }}
        >
          <label htmlFor="now-first" className="sr-only">
            Tarea que quieres empezar
          </label>
          <input
            id="now-first"
            className={fieldClass}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ej: ordenar mi habitación"
          />
          <Button type="submit" variant="primary" busy={busy} icon={<Hammer className="size-4" aria-hidden="true" />}>
            Trocear y empezar
          </Button>
        </form>
      </Card>
    );
  }

  const { top, step, total, doneCount } = next;
  const isWhole = step.id === top.id;
  const elapsed = running && state.timer ? now - state.timer.startedAt : 0;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span className="min-w-0 truncate">
            {isWhole ? 'Tarea' : 'De la tarea'}: <span className="text-ink">{top.text}</span>
          </span>
          {!isWhole && (
            <span className="tabular-nums">
              Paso {doneCount + 1} de {total}
            </span>
          )}
        </div>
        {!isWhole && (
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-bg"
            role="progressbar"
            aria-label={`Progreso de ${top.text}`}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={doneCount}
          >
            <div className="h-full bg-accent transition-all" style={{ width: `${(doneCount / total) * 100}%` }} />
          </div>
        )}

        <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-accent">Ahora, solo esto</p>
        <h2 className="mt-1 text-2xl font-semibold leading-snug text-ink sm:text-3xl" aria-live="polite">
          {step.text}
        </h2>

        <fieldset className="mt-5">
          <legend className="text-xs text-muted">¿Cuánto crees que tardas? (opcional: así aprendo cómo calculas)</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {GUESSES.map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={step.guessMin === g}
                onClick={() => app.setGuess(step.id, step.guessMin === g ? null : g)}
                className={`min-h-9 rounded-full border px-3 text-sm tabular-nums transition ${
                  step.guessMin === g ? 'border-accent bg-accent text-onaccent' : 'border-line text-ink hover:border-accent'
                }`}
              >
                {formatMinutes(g)}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button
            variant="primary"
            className="min-h-14 flex-1 text-base"
            icon={<Check className="size-5" aria-hidden="true" />}
            onClick={() => app.toggle(step.id)}
          >
            Hecho
          </Button>
          {running ? (
            <Button
              className="min-h-14 tabular-nums"
              icon={<Square className="size-4" aria-hidden="true" />}
              onClick={app.stopTimer}
              aria-label={`Parar cronómetro, llevas ${clock(elapsed)}`}
            >
              {clock(elapsed)}
            </Button>
          ) : (
            <Button className="min-h-14" icon={<Play className="size-4" aria-hidden="true" />} onClick={() => app.startTimer(step.id)}>
              Cronometrar
            </Button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="ghost" icon={<SkipForward className="size-4" aria-hidden="true" />} onClick={() => app.skip(top.id)}>
            Ahora no
          </Button>
          {step.steps.length === 0 && (
            <Button
              variant="ghost"
              busy={busy}
              icon={<Hammer className="size-4" aria-hidden="true" />}
              onClick={() => void run(() => app.guard(() => app.split(step.id)))}
            >
              Es demasiado grande: trocear
            </Button>
          )}
        </div>
      </Card>
      <p className="text-center text-xs text-muted">
        «Ahora no» no penaliza: la tarea vuelve al final de la cola.{' '}
        <button type="button" className="underline hover:text-ink" onClick={onGoToTasks}>
          Ver todas las tareas
        </button>
      </p>
    </div>
  );
}
