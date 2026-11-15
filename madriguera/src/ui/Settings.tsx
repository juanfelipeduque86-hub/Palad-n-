import { Download, Lock, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AIError, MODEL, PRICE } from '../ai/provider';
import { ACCENTS } from '../core/palette';
import { RANKS, rankFor } from '../core/ranks';
import { Button, IconButton, Label, fieldClass, useBusy } from './kit';
import type { App } from './useApp';

const SYNC_TEXT = {
  device: 'Tus datos se guardan solo en este navegador. Haz una copia de vez en cuando.',
  syncing: 'Guardando en tu cuenta de Claude…',
  synced: 'Tus datos se guardan en tu cuenta de Claude y te siguen a otros dispositivos.',
  error: 'No pude guardar en tu cuenta de Claude. Siguen a salvo en este navegador.',
} as const;

export function Settings({ app, open, onClose }: { app: App; open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [draftKey, setDraftKey] = useState(app.key.apiKey);
  const [remember, setRemember] = useState(app.key.remember);
  const [testing, runTest] = useBusy();
  const { rank, next, progress } = rankFor(app.state.loot);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setDraftKey(app.key.apiKey);
      setRemember(app.key.remember);
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open, app.key]);

  const saveKey = () => {
    app.setKey({ apiKey: draftKey.trim(), remember });
    app.toast(draftKey.trim() ? 'API key guardada.' : 'API key borrada.');
  };

  const test = () =>
    runTest(async () => {
      if (!app.ai) return app.toast('Primero guarda una API key.', 'warn');
      try {
        const { text, usage } = await app.ai.ask('Responde solo con la palabra: listo');
        if (usage) app.onUsage(usage);
        app.toast(`La IA responde bien («${text.trim().slice(0, 20)}»).`);
      } catch (err) {
        app.toast(err instanceof AIError ? err.message : 'La prueba falló por un error inesperado.', 'error');
      }
    });

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="settings-title"
      className="m-auto max-h-[90dvh] w-[min(94vw,520px)] overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/70"
    >
      <div className="flex flex-col gap-6 p-6">
        <div className="flex items-center justify-between">
          <h2 id="settings-title" className="text-lg font-bold">
            Ajustes
          </h2>
          <IconButton label="Cerrar ajustes" onClick={onClose}>
            <X className="size-5" aria-hidden="true" />
          </IconButton>
        </div>

        <section>
          <h3 className="text-sm font-semibold">Tu rango: {rank.name}</h3>
          <p className="mt-1 text-sm text-muted">
            {app.state.loot} de botín.{' '}
            {next ? `Te faltan ${next.min - app.state.loot} para ser ${next.name}.` : 'Has llegado a lo más alto.'}
          </p>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-bg"
            role="progressbar"
            aria-label="Progreso al siguiente rango"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <div className="h-full bg-accent" style={{ width: `${progress * 100}%` }} />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">Colores (se desbloquean con el botín)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {RANKS.map((r) => {
              const locked = app.state.loot < r.min;
              const active = app.state.theme === r.theme;
              return (
                <button
                  key={r.theme}
                  type="button"
                  disabled={locked}
                  aria-pressed={active}
                  onClick={() => app.setTheme(r.theme)}
                  className={`flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm ${
                    active ? 'border-accent text-ink' : 'border-line text-ink'
                  } disabled:cursor-not-allowed disabled:text-muted`}
                >
                  {locked ? (
                    <Lock className="size-3.5" aria-hidden="true" />
                  ) : (
                    <span className="size-3.5 rounded-full" style={{ background: ACCENTS[r.theme] }} aria-hidden="true" />
                  )}
                  {r.themeName}
                  {locked && <span className="text-xs">({r.min})</span>}
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <h3 className="text-sm font-semibold">Inteligencia artificial</h3>
          {app.aiStatus === 'page' ? (
            <p className="mt-1 text-sm text-muted">
              Activa. Esta página usa Claude con tu propia cuenta: la primera vez te pedirá permiso. No necesitas
              ninguna clave.
            </p>
          ) : (
            <div className="mt-1 flex flex-col gap-3">
              <p className="text-sm text-muted">
                {app.aiStatus === 'checking'
                  ? 'Comprobando si esta página tiene IA propia…'
                  : app.aiStatus === 'key'
                    ? 'Activa con tu API key.'
                    : 'Sin IA: todas las herramientas funcionan en modo básico. Con una API key de Anthropic dan respuestas a medida.'}
              </p>
              <div>
                <Label htmlFor="api-key">API key de Anthropic</Label>
                <input
                  id="api-key"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  className={fieldClass}
                  value={draftKey}
                  onChange={(e) => setDraftKey(e.target.value)}
                  placeholder="sk-ant-…"
                />
              </div>
              <label className="flex items-start gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  className="mt-1 accent-(--accent)"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                <span>
                  Recordar en este dispositivo
                  <span className="block text-xs text-muted">
                    Si no lo marcas, la clave se olvida al cerrar la pestaña. Nunca se incluye en copias ni se sincroniza.
                  </span>
                </span>
              </label>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={saveKey}>
                  Guardar clave
                </Button>
                <Button busy={testing} onClick={() => void test()}>
                  Probar conexión
                </Button>
              </div>
              <p className="text-xs text-muted">
                Modelo: {MODEL} (${PRICE.input} por millón de tokens de entrada, ${PRICE.output} de salida). Gasto
                estimado en este dispositivo: <strong className="text-ink">${app.spent.usd.toFixed(4)}</strong> en{' '}
                {app.spent.calls} llamadas.
              </p>
            </div>
          )}
        </section>

        <section>
          <h3 className="text-sm font-semibold">Tus datos</h3>
          <p className="mt-1 text-sm text-muted">{SYNC_TEXT[app.sync]}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button icon={<Download className="size-4" aria-hidden="true" />} onClick={() => void app.exportData()}>
              Guardar copia
            </Button>
            <Button icon={<Upload className="size-4" aria-hidden="true" />} onClick={() => fileRef.current?.click()}>
              Restaurar copia
            </Button>
            <input
              ref={fileRef}
              id="import-file"
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="Archivo de copia de seguridad"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                void file.text().then(app.importData);
              }}
            />
          </div>
        </section>
      </div>
    </dialog>
  );
}
