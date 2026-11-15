import { ArrowLeft, Backpack, CookingPot, Copy, Eye, Hammer, Hourglass, ScrollText, TriangleAlert } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { aiCook, aiEstimate, aiLoot, aiScribe, aiSniff, type LootGroup } from '../ai/tools';
import { DEFAULT_MULTIPLIER, MIN_SAMPLES, estimateLocal, formatMinutes, personalMultiplier, type Estimate } from '../core/estimate';
import { lootLocal } from '../core/loot';
import { cookLocal, type Energy, type RecipeSuggestion } from '../core/recipes';
import { TONES, scribeLocal, type ToneId } from '../core/scribe';
import { sniffLocal, type SniffResult } from '../core/sniff';
import { Button, Card, Label, ModeBadge, fieldClass, useBusy } from './kit';
import type { App } from './useApp';

type ToolId = 'loot' | 'hourglass' | 'scribe' | 'sniffer' | 'cauldron';

interface ToolMeta {
  id: ToolId;
  /** What it does, in plain words. This is the name people read first. */
  title: string;
  /** The goblin nickname: flavour only. */
  nick: string;
  blurb: string;
  icon: ReactNode;
}

const TOOLS: readonly ToolMeta[] = [
  {
    id: 'loot',
    title: 'Vaciar la cabeza',
    nick: 'El Saco de Botín',
    blurb: 'Escribe todo lo que te ronda, sin orden. Sale una lista de tareas.',
    icon: <Backpack className="size-6" aria-hidden="true" />,
  },
  {
    id: 'hourglass',
    title: '¿Cuánto tardaré?',
    nick: 'El Reloj de Arena',
    blurb: 'Tiempo real de una actividad, contando arranque e imprevistos. Aprende de tus cronómetros.',
    icon: <Hourglass className="size-6" aria-hidden="true" />,
  },
  {
    id: 'scribe',
    title: 'Reescribir un texto',
    nick: 'El Escriba',
    blurb: 'Pega tu mensaje tal cual te salió y elige cómo quieres que suene.',
    icon: <ScrollText className="size-6" aria-hidden="true" />,
  },
  {
    id: 'sniffer',
    title: 'Leer el tono de un mensaje',
    nick: 'El Olfateador',
    blurb: 'Pistas sobre cómo puede sonar un mensaje. Son posibilidades, nunca certezas.',
    icon: <Eye className="size-6" aria-hidden="true" />,
  },
  {
    id: 'cauldron',
    title: '¿Qué cocino?',
    nick: 'El Caldero',
    blurb: 'Dime qué tienes y cuánta energía te queda, y te propongo algo sencillo.',
    icon: <CookingPot className="size-6" aria-hidden="true" />,
  },
];

function CopyButton({ app, text }: { app: App; text: string }) {
  return (
    <Button
      className="min-h-9 px-3 text-xs"
      icon={<Copy className="size-4" aria-hidden="true" />}
      onClick={() => {
        navigator.clipboard.writeText(text).then(
          () => app.toast('Copiado.'),
          () => app.toast('No pude copiar. Selecciona el texto a mano.', 'warn'),
        );
      }}
    >
      Copiar
    </Button>
  );
}

function BasicNote({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted">Modo básico, sin IA: {children}</p>;
}

/* ------------------------------ Vaciar la cabeza ------------------------------ */

function LootTool({ app, onSent }: { app: App; onSent: () => void }) {
  const [text, setText] = useState('');
  const [groups, setGroups] = useState<LootGroup[] | null>(null);
  const [busy, run] = useBusy();

  const go = () =>
    run(() =>
      app.guard(async () => {
        if (!text.trim()) return app.toast('Escribe algo primero.', 'warn');
        const result = app.ai ? await aiLoot(app.ai, text, app.onUsage) : [{ name: 'Tareas', tasks: lootLocal(text) }];
        const filled = result.filter((g) => g.tasks.length > 0);
        if (filled.length === 0) return app.toast('No encontré tareas en ese texto.', 'warn');
        setGroups(filled);
      }),
    );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Label htmlFor="loot-input">Todo lo que te ronda la cabeza</Label>
        <textarea
          id="loot-input"
          rows={6}
          className={fieldClass}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ej: tengo que llamar al dentista y también pagar la luz, ah y el regalo de mamá…"
        />
      </div>
      <Button variant="primary" busy={busy} className="self-start" onClick={() => void go()}>
        Sacar la lista
      </Button>
      {!app.ai && <BasicNote>separa por comas, puntos e «y». No agrupa ni reformula.</BasicNote>}
      {groups && (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          {groups.map((g) => (
            <div key={g.name} className="rounded-xl border border-line bg-bg p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-accent">{g.name}</h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink select-text">
                {g.tasks.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          ))}
          <Button
            variant="primary"
            className="self-start"
            icon={<Hammer className="size-4" aria-hidden="true" />}
            onClick={() => {
              app.addMany(groups.flatMap((g) => g.tasks));
              setGroups(null);
              setText('');
              onSent();
            }}
          >
            Añadir todo a mis tareas
          </Button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ ¿Cuánto tardaré? ------------------------------ */

function HourglassTool({ app }: { app: App }) {
  const [activity, setActivity] = useState('');
  const [guess, setGuess] = useState('');
  const [result, setResult] = useState<Estimate | null>(null);
  const [busy, run] = useBusy();
  const samples = app.state.samples;
  const mult = personalMultiplier(samples);

  const go = () =>
    run(() =>
      app.guard(async () => {
        if (!activity.trim()) return app.toast('¿Qué actividad quieres medir?', 'warn');
        const g = Number(guess) > 0 ? Number(guess) : null;
        if (app.ai) {
          setResult(await aiEstimate(app.ai, activity, g, mult, app.onUsage));
          return;
        }
        const local = estimateLocal(activity, g, mult);
        if (!local) return app.toast('No conozco esa actividad: dime cuánto crees que tardas, en minutos.', 'warn');
        setResult(local);
      }),
    );

  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-xl border border-line bg-bg p-3 text-sm text-ink">
        {mult ? (
          <>
            Según tus últimos {samples.length} pasos cronometrados, tardas <strong>×{mult}</strong> de lo que calculas.
            Uso ese número en tus estimaciones.
          </>
        ) : (
          <>
            Aún no te conozco: uso ×{DEFAULT_MULTIPLIER} por defecto. Cronometra {MIN_SAMPLES - samples.length > 0 ? MIN_SAMPLES - samples.length : 0}{' '}
            pasos más en «Ahora» (con tu cálculo puesto) y usaré tu ritmo real.
          </>
        )}
      </p>
      <form
        className="grid grid-cols-1 items-end gap-3 sm:grid-cols-12"
        onSubmit={(e) => {
          e.preventDefault();
          void go();
        }}
      >
        <div className="sm:col-span-6">
          <Label htmlFor="hg-activity">Actividad</Label>
          <input
            id="hg-activity"
            className={fieldClass}
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
            placeholder="Ej: lavar la loza acumulada"
          />
        </div>
        <div className="sm:col-span-3">
          <Label htmlFor="hg-guess">Tu cálculo (min)</Label>
          <input
            id="hg-guess"
            type="number"
            min={1}
            inputMode="numeric"
            className={fieldClass}
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            placeholder="20"
          />
        </div>
        <Button type="submit" variant="primary" busy={busy} className="sm:col-span-3">
          Estimar
        </Button>
      </form>
      {result && (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <p className="text-sm text-muted">
            Tiempo real estimado: <span className="font-display text-4xl text-ink">≈ {formatMinutes(result.total)}</span>
          </p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {result.parts.map((p) => (
              <li key={p.label} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-bg px-4 py-3 text-sm">
                <span className="text-ink">{p.label}</span>
                <span className="font-semibold whitespace-nowrap text-accent tabular-nums">{formatMinutes(p.minutes)}</span>
              </li>
            ))}
          </ul>
          {result.note && <p className="text-sm text-muted">{result.note}</p>}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Reescribir ------------------------------ */

function ScribeTool({ app }: { app: App }) {
  const [text, setText] = useState('');
  const [tone, setTone] = useState<ToneId>('profesional');
  const [out, setOut] = useState<string | null>(null);
  const [busy, run] = useBusy();

  const go = () =>
    run(() =>
      app.guard(async () => {
        if (!text.trim()) return app.toast('Pega primero el texto.', 'warn');
        const prompt = TONES.find((t) => t.id === tone)?.prompt ?? tone;
        setOut(app.ai ? await aiScribe(app.ai, text, prompt, app.onUsage) : scribeLocal(text, tone));
      }),
    );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Label htmlFor="scribe-input">Tu texto original</Label>
        <textarea
          id="scribe-input"
          rows={4}
          className={fieldClass}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ej: Oye no voy a poder llegar hoy porque estoy reventado y tengo mil cosas, mejor lo vemos mañana"
        />
      </div>
      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-12">
        <div className="sm:col-span-7">
          <Label htmlFor="scribe-tone">¿Cómo quieres que suene?</Label>
          <select id="scribe-tone" className={fieldClass} value={tone} onChange={(e) => setTone(e.target.value as ToneId)}>
            {TONES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <Button variant="primary" busy={busy} className="sm:col-span-5" onClick={() => void go()}>
          Reescribir
        </Button>
      </div>
      {!app.ai && <BasicNote>quita muletillas y da formato. Para cambiar el tono de verdad hace falta la IA.</BasicNote>}
      {out !== null && (
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-accent">Resultado</span>
            <CopyButton app={app} text={out} />
          </div>
          <div className="rounded-xl border border-line bg-bg p-4 text-sm leading-relaxed whitespace-pre-line text-ink select-text">{out}</div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Leer el tono ------------------------------ */

const CONFIDENCE_LABEL = { baja: 'Poco seguro', media: 'Algo probable', alta: 'Bastante claro' } as const;

function SnifferTool({ app }: { app: App }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState<SniffResult | null>(null);
  const [busy, run] = useBusy();

  const go = () =>
    run(() =>
      app.guard(async () => {
        if (!text.trim()) return app.toast('Pega primero el mensaje.', 'warn');
        setResult(app.ai ? await aiSniff(app.ai, text, app.onUsage) : sniffLocal(text));
      }),
    );

  return (
    <div className="flex flex-col gap-4">
      <p className="flex gap-2 rounded-xl border border-warn/50 bg-warn/10 p-3 text-sm text-ink">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden="true" />
        <span>
          Nadie puede saber el tono real solo con el texto, tampoco una IA. Esto te da <strong>posibles lecturas</strong>,
          no la verdad. Si el mensaje te preocupa, pregunta a la persona.
        </span>
      </p>
      <div>
        <Label htmlFor="sniffer-input">Mensaje a revisar</Label>
        <textarea
          id="sniffer-input"
          rows={4}
          className={fieldClass}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ej: Ok. Hazlo como quieras entonces."
        />
      </div>
      <Button variant="primary" busy={busy} className="self-start" onClick={() => void go()}>
        Buscar pistas
      </Button>
      {!app.ai && <BasicNote>busca frases y signos conocidos. No entiende el contexto ni la ironía.</BasicNote>}
      {result && (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Podría leerse así</h4>
          <ul className="flex flex-col gap-2">
            {result.readings.map((r) => (
              <li key={r.tone} className="rounded-xl border border-line bg-bg p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{r.tone}</span>
                  <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">
                    {CONFIDENCE_LABEL[r.confidence]}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">{r.why}</p>
              </li>
            ))}
          </ul>
          {result.advice && (
            <p className="rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm text-ink">
              <strong>Qué puedes hacer:</strong> {result.advice}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ ¿Qué cocino? ------------------------------ */

const ENERGY: readonly { value: Energy; label: string; prompt: string }[] = [
  { value: 1, label: 'Sin fuerzas', prompt: 'muy poca energía: máximo 10 minutos y casi nada que fregar' },
  { value: 2, label: 'Normal', prompt: 'energía normal: unos 20 minutos' },
  { value: 3, label: 'Con ganas', prompt: 'ganas de cocinar algo un poco más elaborado' },
];

function recipeText(r: RecipeSuggestion): string {
  return [
    `${r.name} (≈ ${formatMinutes(r.minutes)})`,
    r.missing.length ? `Te falta: ${r.missing.join(', ')}` : '',
    '',
    ...r.steps.map((s, i) => `${i + 1}. ${s}`),
    r.tip ? `\nTruco: ${r.tip}` : '',
  ]
    .filter((line, i) => line !== '' || i === 2)
    .join('\n');
}

function CauldronTool({ app }: { app: App }) {
  const [ingredients, setIngredients] = useState('');
  const [energy, setEnergy] = useState<Energy>(2);
  const [recipe, setRecipe] = useState<RecipeSuggestion | null>(null);
  const [busy, run] = useBusy();

  const go = () =>
    run(() =>
      app.guard(async () => {
        if (!ingredients.trim()) return app.toast('Dime qué ingredientes tienes.', 'warn');
        if (app.ai) {
          const prompt = ENERGY.find((e) => e.value === energy)?.prompt ?? '';
          setRecipe(await aiCook(app.ai, ingredients, prompt, app.onUsage));
          return;
        }
        const local = cookLocal(ingredients, energy);
        if (!local) {
          setRecipe(null);
          return app.toast('Con eso no me sale ninguna de mis recetas básicas. Prueba a añadir huevos, arroz, pasta, pan o queso.', 'warn');
        }
        setRecipe(local);
      }),
    );

  return (
    <div className="flex flex-col gap-4">
      <form
        className="grid grid-cols-1 items-end gap-3 sm:grid-cols-12"
        onSubmit={(e) => {
          e.preventDefault();
          void go();
        }}
      >
        <div className="sm:col-span-6">
          <Label htmlFor="cauldron-input">Ingredientes que tienes</Label>
          <input
            id="cauldron-input"
            className={fieldClass}
            value={ingredients}
            onChange={(e) => setIngredients(e.target.value)}
            placeholder="Ej: huevos, arroz, media cebolla, queso"
          />
        </div>
        <div className="sm:col-span-3">
          <Label htmlFor="cauldron-energy">Energía</Label>
          <select id="cauldron-energy" className={fieldClass} value={energy} onChange={(e) => setEnergy(Number(e.target.value) as Energy)}>
            {ENERGY.map((e) => (
              <option key={e.value} value={e.value}>
                {e.label}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="primary" busy={busy} className="sm:col-span-3">
          Proponer plato
        </Button>
      </form>
      {!app.ai && <BasicNote>elige entre 13 recetas sencillas la que mejor encaja con lo que tienes.</BasicNote>}
      {recipe && (
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-accent">Propuesta</span>
            <CopyButton app={app} text={recipeText(recipe)} />
          </div>
          <div className="rounded-xl border border-line bg-bg p-4 text-sm text-ink select-text">
            <p className="text-lg font-semibold">
              {recipe.name} <span className="text-sm font-normal text-muted">≈ {formatMinutes(recipe.minutes)}</span>
            </p>
            {recipe.missing.length > 0 && <p className="mt-1 text-warn">Te falta: {recipe.missing.join(', ')}</p>}
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 leading-relaxed">
              {recipe.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {recipe.tip && <p className="mt-3 text-muted">Truco: {recipe.tip}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Shell ------------------------------ */

export function Tools({ app, onGoToTasks }: { app: App; onGoToTasks: () => void }) {
  const [open, setOpen] = useState<ToolId | null>(null);
  const meta = TOOLS.find((t) => t.id === open);

  if (!meta) {
    return (
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {TOOLS.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => setOpen(t.id)}
              className="flex h-full w-full items-start gap-4 rounded-2xl border border-line bg-surface p-5 text-left transition hover:border-accent"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">{t.icon}</span>
              <span className="min-w-0">
                <span className="block text-base font-semibold text-ink">{t.title}</span>
                <span className="block text-xs text-accent">{t.nick}</span>
                <span className="mt-1 block text-sm text-muted">{t.blurb}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <Card>
      <Button variant="ghost" className="-ml-3 min-h-9" icon={<ArrowLeft className="size-4" aria-hidden="true" />} onClick={() => setOpen(null)}>
        Todas las herramientas
      </Button>
      <div className="mt-2 mb-5">
        <h2 className="flex flex-wrap items-center gap-2 text-xl font-bold text-ink">
          {meta.title} <ModeBadge ai={app.ai !== null} />
        </h2>
        <p className="text-xs text-accent">{meta.nick}</p>
        <p className="mt-1 text-sm text-muted">{meta.blurb}</p>
      </div>
      {open === 'loot' && <LootTool app={app} onSent={onGoToTasks} />}
      {open === 'hourglass' && <HourglassTool app={app} />}
      {open === 'scribe' && <ScribeTool app={app} />}
      {open === 'sniffer' && <SnifferTool app={app} />}
      {open === 'cauldron' && <CauldronTool app={app} />}
    </Card>
  );
}
