import type { Estimate } from '../core/estimate';
import type { RecipeSuggestion } from '../core/recipes';
import type { Confidence, SniffResult } from '../core/sniff';
import { isRecord, stringList } from './parse';
import { AIError, askJSON, type AIProvider, type Usage } from './provider';

const PERSONA =
  'Eres un ayudante práctico para personas con TDAH. Escribes en español claro, con frases cortas, ' +
  'sin juzgar y sin jerga. Responde SOLO con un objeto JSON válido, sin texto antes ni después.';

const build = (task: string, shape: string, data: string): string =>
  `${PERSONA}\n\nTarea: ${task}\n\nForma exacta del JSON:\n${shape}\n\nDatos:\n${data}`;

type OnUsage = (u: Usage) => void;

const SIZES = ['2 o 3 pasos grandes', '3 o 4 pasos', '4 a 6 pasos', '6 a 8 pasos pequeños', '8 a 12 pasos diminutos'];

export async function aiSplit(
  ai: AIProvider,
  task: string,
  context: string[],
  level: number,
  onUsage?: OnUsage,
): Promise<string[]> {
  const size = SIZES[Math.min(5, Math.max(1, level)) - 1] ?? SIZES[2];
  const data = context.length ? `Tarea: ${task}\nForma parte de: ${context.join(' > ')}` : `Tarea: ${task}`;
  const v = await askJSON(
    ai,
    build(
      `Divide la tarea en ${size}. Cada paso es una acción física concreta, empieza por un verbo, ` +
        'tiene menos de 15 palabras y va en orden.',
      '{"steps": ["paso 1", "paso 2"]}',
      data,
    ),
    onUsage,
  );
  const steps = isRecord(v) ? stringList(v.steps, 15) : [];
  if (steps.length === 0) throw new AIError('bad_reply');
  return steps;
}

export async function aiScribe(ai: AIProvider, text: string, tone: string, onUsage?: OnUsage): Promise<string> {
  const v = await askJSON(
    ai,
    build(
      `Reescribe el texto con este tono: ${tone}. Mantén el significado y todos los datos; no inventes nada. ` +
        'El resultado es para enviarlo a otra persona.',
      '{"rewritten": "texto reescrito"}',
      text,
    ),
    onUsage,
  );
  if (!isRecord(v) || typeof v.rewritten !== 'string' || !v.rewritten.trim()) throw new AIError('bad_reply');
  return v.rewritten.trim();
}

const asConfidence = (v: unknown): Confidence => (v === 'alta' || v === 'media' ? v : 'baja');

export async function aiSniff(ai: AIProvider, text: string, onUsage?: OnUsage): Promise<SniffResult> {
  const v = await askJSON(
    ai,
    build(
      'Analiza el tono de este mensaje para alguien a quien le cuesta leer entre líneas. Un texto solo nunca ' +
        'permite estar seguro: da entre 2 y 3 lecturas POSIBLES, de la más probable a la menos, cada una con su ' +
        'confianza. Usa "alta" solo si el texto lo dice de forma explícita. No des un veredicto único. ' +
        'El consejo dice cómo responder sin asumir lo peor.',
      '{"readings": [{"tone": "2-4 palabras", "why": "1-2 frases", "confidence": "baja|media|alta"}], "advice": "2-3 frases"}',
      text,
    ),
    onUsage,
  );
  if (!isRecord(v) || !Array.isArray(v.readings)) throw new AIError('bad_reply');
  const readings = v.readings
    .filter(isRecord)
    .filter((r) => typeof r.tone === 'string' && typeof r.why === 'string')
    .slice(0, 3)
    .map((r) => ({ tone: String(r.tone), why: String(r.why), confidence: asConfidence(r.confidence) }));
  if (readings.length === 0) throw new AIError('bad_reply');
  return { readings, advice: typeof v.advice === 'string' ? v.advice : '' };
}

export async function aiEstimate(
  ai: AIProvider,
  activity: string,
  guessMin: number | null,
  multiplier: number | null,
  onUsage?: OnUsage,
): Promise<Estimate> {
  const facts = [
    `Actividad: ${activity}`,
    guessMin ? `La persona cree que tarda ${guessMin} minutos.` : '',
    multiplier ? `Según sus tareas cronometradas, suele tardar ${multiplier} veces lo que calcula.` : '',
  ].filter(Boolean);
  const v = await askJSON(
    ai,
    build(
      'Estima de forma realista cuánto tarda la actividad, incluyendo arrancar, preparar, la tarea, ' +
        'imprevistos y recoger. Da de 3 a 5 partes con minutos enteros y una nota breve con un consejo.',
      '{"parts": [{"label": "nombre de la parte", "minutes": 10}], "note": "1-2 frases"}',
      facts.join('\n'),
    ),
    onUsage,
  );
  if (!isRecord(v) || !Array.isArray(v.parts)) throw new AIError('bad_reply');
  const parts = v.parts
    .filter(isRecord)
    .filter((p) => typeof p.label === 'string' && typeof p.minutes === 'number' && p.minutes > 0)
    .slice(0, 6)
    .map((p) => ({ label: String(p.label), minutes: Math.round(Number(p.minutes)) }));
  if (parts.length === 0) throw new AIError('bad_reply');
  return {
    parts,
    total: parts.reduce((n, p) => n + p.minutes, 0),
    note: typeof v.note === 'string' ? v.note : '',
  };
}

export interface LootGroup {
  name: string;
  tasks: string[];
}

export async function aiLoot(ai: AIProvider, text: string, onUsage?: OnUsage): Promise<LootGroup[]> {
  const v = await askJSON(
    ai,
    build(
      'Convierte esta descarga mental en tareas claras que empiecen por un verbo. Agrúpalas en 1 a 5 ' +
        'categorías de nombre corto. Ignora lo que no sea una tarea.',
      '{"groups": [{"name": "categoría", "tasks": ["tarea 1", "tarea 2"]}]}',
      text,
    ),
    onUsage,
  );
  if (!isRecord(v) || !Array.isArray(v.groups)) throw new AIError('bad_reply');
  const groups = v.groups
    .filter(isRecord)
    .map((g) => ({ name: typeof g.name === 'string' ? g.name : 'Tareas', tasks: stringList(g.tasks, 30) }))
    .filter((g) => g.tasks.length > 0)
    .slice(0, 6);
  if (groups.length === 0) throw new AIError('bad_reply');
  return groups;
}

export async function aiCook(
  ai: AIProvider,
  ingredients: string,
  energy: string,
  onUsage?: OnUsage,
): Promise<RecipeSuggestion> {
  const v = await askJSON(
    ai,
    build(
      `Propón UNA receta sencilla usando sobre todo estos ingredientes. La persona tiene ${energy}. ` +
        'Puedes asumir sal, aceite y agua. Pasos cortos y concretos. En "missing" pon solo ingredientes ' +
        'imprescindibles que no estén en la lista (mejor ninguno).',
      '{"name": "nombre", "minutes": 15, "steps": ["paso 1"], "tip": "un truco", "missing": []}',
      ingredients,
    ),
    onUsage,
  );
  if (!isRecord(v) || typeof v.name !== 'string') throw new AIError('bad_reply');
  const steps = stringList(v.steps, 12);
  if (steps.length === 0) throw new AIError('bad_reply');
  return {
    name: v.name,
    minutes: typeof v.minutes === 'number' && v.minutes > 0 ? Math.round(v.minutes) : 15,
    steps,
    tip: typeof v.tip === 'string' ? v.tip : '',
    missing: stringList(v.missing, 5),
  };
}
