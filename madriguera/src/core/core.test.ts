import { describe, expect, it } from 'vitest';
import { estimateLocal, formatMinutes, personalMultiplier } from './estimate';
import { lootLocal } from './loot';
import { ACCENTS, BASE, contrast } from './palette';
import { RANKS, rankFor, unlockedThemes } from './ranks';
import { cookLocal } from './recipes';
import { scribeLocal } from './scribe';
import { sniffLocal } from './sniff';
import { splitLocal } from './split';
import { ImportError, emptyState, exportState, importState, migrateV1, sanitizeState } from './storage';
import {
  PARENT_BONUS,
  newTask,
  nextStep,
  removeTask,
  sendToBack,
  setSteps,
  sweepDone,
  toggleDone,
} from './tasks';
import type { Task } from './types';

let n = 0;
const id = () => `id${(n += 1)}`;
const task = (text: string, steps: string[] = []): Task => ({
  ...newTask(text, id()),
  steps: steps.map((s) => newTask(s, id())),
});

describe('botín (crítica 7: no se puede trampear)', () => {
  it('paga una vez por tarea aunque se marque y desmarque', () => {
    const t = task('a');
    const first = toggleDone([t], t.id);
    expect(first.gained).toBe(1);
    const undone = toggleDone(first.tasks, t.id);
    expect(undone.gained).toBe(0);
    expect(undone.completed).toBe(false);
    const again = toggleDone(undone.tasks, t.id);
    expect(again.gained).toBe(0);
    expect(again.tasks[0]?.done).toBe(true);
  });

  it('completar el último paso completa la tarea madre y da bonus', () => {
    const t = task('madre', ['uno', 'dos']);
    const a = toggleDone([t], t.steps[0]!.id);
    expect(a.gained).toBe(1);
    expect(a.tasks[0]?.done).toBe(false);
    const b = toggleDone(a.tasks, t.steps[1]!.id);
    expect(b.gained).toBe(1 + PARENT_BONUS);
    expect(b.tasks[0]?.done).toBe(true);
  });

  it('desmarcar un paso reabre la madre sin devolver ni volver a pagar', () => {
    const t = task('madre', ['uno']);
    const a = toggleDone([t], t.steps[0]!.id);
    const b = toggleDone(a.tasks, t.steps[0]!.id);
    expect(b.tasks[0]?.done).toBe(false);
    const c = toggleDone(b.tasks, t.steps[0]!.id);
    expect(c.gained).toBe(0);
  });

  it('marcar la madre marca todos los pasos', () => {
    const t = task('madre', ['uno', 'dos']);
    const r = toggleDone([t], t.id);
    expect(r.gained).toBe(3);
    expect(r.tasks[0]?.steps.every((s) => s.done)).toBe(true);
  });
});

describe('árbol de tareas', () => {
  it('no vuelve a trocear una tarea que ya tiene pasos (crítica 4: sin duplicados)', () => {
    const t = task('a');
    const once = setSteps([t], t.id, ['x', 'y'], id);
    const twice = setSteps(once, t.id, ['z'], id);
    expect(twice[0]?.steps.map((s) => s.text)).toEqual(['x', 'y']);
  });

  it('borra y barre sin tocar el resto', () => {
    const a = task('a', ['a1', 'a2']);
    const b = task('b');
    expect(removeTask([a, b], a.steps[0]!.id)[0]?.steps).toHaveLength(1);
    const done = toggleDone([a, b], b.id).tasks;
    expect(sweepDone(done).map((t) => t.text)).toEqual(['a']);
  });
});

describe('«Ahora» elige por ti (crítica 6)', () => {
  it('da el primer paso sin hacer de la primera tarea pendiente', () => {
    const a = task('a', ['a1', 'a2']);
    const b = task('b');
    const after = toggleDone([a, b], a.steps[0]!.id).tasks;
    const next = nextStep(after);
    expect(next?.step.text).toBe('a2');
    expect(next?.doneCount).toBe(1);
    expect(next?.total).toBe(2);
  });

  it('pone primero las tareas fijadas y manda al final las saltadas', () => {
    const a = task('a');
    const b = { ...task('b'), pinned: true };
    expect(nextStep([a, b])?.top.text).toBe('b');
    const skipped = sendToBack([a, b], b.id);
    expect(nextStep(skipped)?.top.text).toBe('a');
  });

  it('devuelve null cuando no queda nada', () => {
    expect(nextStep([])).toBeNull();
  });
});

describe('trocear sin IA (crítica 4: pasos de verdad)', () => {
  it('da pasos distintos según el tipo de tarea', () => {
    const clean = splitLocal('Limpiar la habitación', 3);
    const study = splitLocal('Estudiar para el parcial', 3);
    expect(clean.kind).toBe('limpiar y ordenar');
    expect(study.kind).toBe('estudiar');
    expect(clean.steps).not.toEqual(study.steps);
  });

  it('más picante da más pasos', () => {
    expect(splitLocal('ordenar mi cuarto', 5).steps.length).toBeGreaterThan(splitLocal('ordenar mi cuarto', 1).steps.length);
  });

  it('avisa (kind null) cuando no reconoce la tarea', () => {
    const r = splitLocal('Domar un dragón', 3);
    expect(r.kind).toBeNull();
    expect(r.steps.length).toBeGreaterThan(2);
  });
});

describe('vaciar la cabeza sin IA', () => {
  it('separa una descarga mental en tareas', () => {
    expect(lootLocal('tengo que llamar al dentista y también pagar la luz, ah y el regalo de mamá')).toEqual([
      'Llamar al dentista',
      'Pagar la luz',
      'El regalo de mamá',
    ]);
  });
});

describe('reloj que aprende (crítica 12)', () => {
  it('no opina hasta tener 3 medidas y luego usa la mediana', () => {
    expect(personalMultiplier([{ guessMin: 10, actualMin: 20 }])).toBeNull();
    const m = personalMultiplier([
      { guessMin: 10, actualMin: 20 },
      { guessMin: 10, actualMin: 15 },
      { guessMin: 5, actualMin: 20 },
    ]);
    expect(m).toBe(2);
  });

  it('usa el multiplicador personal en la estimación', () => {
    const generic = estimateLocal('algo', 20, null);
    const personal = estimateLocal('algo', 20, 2);
    expect(personal!.total).toBeGreaterThan(generic!.total);
    expect(personal!.note).toContain('×2');
  });

  it('sin cálculo ni actividad conocida, no inventa', () => {
    expect(estimateLocal('domar un dragón', null, null)).toBeNull();
    expect(estimateLocal('lavar la loza', null, null)).not.toBeNull();
  });

  it('formatea minutos', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(90)).toBe('1 h 30 min');
  });
});

describe('herramientas sin IA (crítica 3: las seis funcionan)', () => {
  it('el escriba quita muletillas y da formato', () => {
    const out = scribeLocal('Oye, no voy a poder llegar hoy. Estoy súper cansado', 'profesional');
    expect(out).toContain('No podré llegar hoy');
    expect(out).not.toMatch(/oye|súper/i);
    expect(scribeLocal('Compra pan. Llama a Ana', 'vinetas').split('\n')).toHaveLength(2);
  });

  it('el olfateador da pistas con confianza, nunca un veredicto (crítica 13)', () => {
    const r = sniffLocal('Ok. Hazlo como quieras entonces.');
    expect(r.readings.length).toBeGreaterThan(0);
    expect(r.readings.every((x) => ['baja', 'media', 'alta'].includes(x.confidence))).toBe(true);
    expect(r.advice).toContain('preguntar');
    expect(sniffLocal('Nos vemos el martes a las diez').readings[0]?.confidence).toBe('baja');
  });

  it('el caldero propone una receta con lo que hay y respeta la energía', () => {
    const r = cookLocal('huevos, queso y media cebolla', 1);
    expect(r?.name).toBe('Tortilla francesa con queso');
    expect(r?.missing).toEqual([]);
    expect(cookLocal('clavos y tornillos', 3)).toBeNull();
    expect(cookLocal('arroz, verdura, huevo, cebolla', 1)?.minutes).toBeLessThanOrEqual(12);
  });
});

describe('rangos (crítica 7: el botín sirve para algo)', () => {
  it('sube de rango y desbloquea colores', () => {
    expect(rankFor(0).rank.name).toBe(RANKS[0]!.name);
    expect(rankFor(5).rank.theme).toBe('ambar');
    expect(rankFor(10).progress).toBeCloseTo(0.5);
    expect(rankFor(999).next).toBeNull();
    expect(unlockedThemes(16)).toEqual(['musgo', 'ambar', 'amatista']);
  });
});

describe('datos (crítica 9: copia de seguridad)', () => {
  it('exporta e importa sin perder nada', () => {
    const state = sanitizeState({ tasks: [task('a', ['a1'])], loot: 7, theme: 'ambar' }, 1000);
    const back = importState(exportState(state, 2000), 3000);
    expect(back.tasks[0]?.steps[0]?.text).toBe('a1');
    expect(back.loot).toBe(7);
    expect(back.theme).toBe('ambar');
  });

  it('rechaza archivos que no son una copia', () => {
    expect(() => importState('hola')).toThrow(ImportError);
    expect(() => importState('{"app":"otra"}')).toThrow(ImportError);
  });

  it('limpia datos corruptos en vez de romperse', () => {
    const s = sanitizeState({ tasks: [{ text: 'ok' }, { nope: 1 }, 'x'], loot: -5, theme: 'fucsia', samples: [{ guessMin: 0 }] });
    expect(s.tasks).toHaveLength(1);
    expect(s.loot).toBe(0);
    expect(s.theme).toBe('musgo');
    expect(s.samples).toEqual([]);
  });

  it('un estado recién creado nunca le gana a una copia guardada', () => {
    expect(emptyState().updatedAt).toBe(0);
    expect(sanitizeState(null).updatedAt).toBe(0);
  });

  it('migra la versión anterior sin regalar botín', () => {
    const s = migrateV1([{ id: 'x', text: 'vieja', done: true, steps: [] }], 4);
    expect(s.loot).toBe(4);
    expect(toggleDone(toggleDone(s.tasks, 'x').tasks, 'x').gained).toBe(0);
  });
});

describe('contraste (crítica 16)', () => {
  const surfaces = [BASE.bg, BASE.surface, BASE.elevated];

  it('el texto normal y el secundario se leen sobre todos los fondos (AA 4.5:1)', () => {
    for (const bg of surfaces) {
      expect(contrast(BASE.ink, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(BASE.muted, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(BASE.danger, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(BASE.warn, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('cada color de acento se lee como texto y como fondo de botón', () => {
    for (const accent of Object.values(ACCENTS)) {
      for (const bg of surfaces) expect(contrast(accent, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(BASE.onaccent, accent)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('los bordes de los controles se distinguen del fondo (3:1 sería ideal; mínimo 1.5:1)', () => {
    for (const bg of surfaces) expect(contrast(BASE.line, bg)).toBeGreaterThanOrEqual(1.5);
  });
});
