import { plain } from './text';

export type Confidence = 'baja' | 'media' | 'alta';

export interface Reading {
  tone: string;
  why: string;
  confidence: Confidence;
}

export interface SniffResult {
  readings: Reading[];
  advice: string;
}

interface Signal {
  test: (raw: string, p: string) => boolean;
  reading: Reading;
}

const words = (s: string): number => s.trim().split(/\s+/).filter(Boolean).length;

const SIGNALS: readonly Signal[] = [
  {
    test: (_r, p) => /\b(como quieras|haz lo que quieras|me da igual|da igual|tu sabras|lo que tu digas)\b/.test(p),
    reading: {
      tone: 'Posible molestia o resignación',
      why: 'Frases como «como quieras» o «da igual» a veces significan que la persona cede sin estar de acuerdo.',
      confidence: 'media',
    },
  },
  {
    test: (r) => words(r) <= 4 && /\.$/.test(r.trim()),
    reading: {
      tone: 'Sequedad… o simple prisa',
      why: 'Es muy corto y termina en punto. Algunas personas escriben así cuando están molestas; otras, siempre.',
      confidence: 'baja',
    },
  },
  {
    test: (r) => (r.match(/\b[A-ZÁÉÍÓÚÑ]{3,}\b/g) ?? []).length >= 2,
    reading: {
      tone: 'Énfasis fuerte',
      why: 'Hay varias palabras en mayúsculas, que suelen leerse como gritar o insistir.',
      confidence: 'media',
    },
  },
  {
    test: (r) => /[!?]{2,}/.test(r),
    reading: {
      tone: 'Emoción intensa',
      why: 'Los signos repetidos (!!, ??) indican sorpresa, urgencia o enfado; el texto solo no dice cuál.',
      confidence: 'baja',
    },
  },
  {
    test: (_r, p) => /\b(segun lo acordado|como te comente|como ya dije|como ya te dije|quedo atent[oa]|a la espera|le recuerdo|te recuerdo)\b/.test(p),
    reading: {
      tone: 'Formal, con un recordatorio',
      why: 'Son fórmulas de trabajo. Suelen ser neutras, pero también se usan para recordar algo pendiente con educación.',
      confidence: 'media',
    },
  },
  {
    test: (_r, p) => /\b(urgente|cuanto antes|hoy mismo|ya mismo|lo antes posible|de inmediato)\b/.test(p),
    reading: {
      tone: 'Urgencia',
      why: 'Pide rapidez de forma explícita. Habla de plazos, no necesariamente de enfado contigo.',
      confidence: 'alta',
    },
  },
  {
    test: (_r, p) => /\b(lo siento|perdona|perdon|disculpa)\b/.test(p),
    reading: {
      tone: 'Disculpa',
      why: 'La persona pide perdón o suaviza lo que dice.',
      confidence: 'alta',
    },
  },
  {
    test: (r, p) => /\b(gracias|por favor|un abrazo|genial|perfecto|me alegra|jaja+)\b/.test(p) || /[😊🙂❤😄👍]/u.test(r),
    reading: {
      tone: 'Cordial',
      why: 'Hay palabras amables o emojis positivos.',
      confidence: 'media',
    },
  },
];

const ASK_ADVICE =
  'Si te importa la relación, lo más fiable es preguntar: «No sé bien cómo leer tu mensaje, ¿está todo bien?».';

/** Looks for tone signals without AI. It lists clues; it never gives a verdict. */
export function sniffLocal(text: string): SniffResult {
  const p = plain(text);
  const readings = SIGNALS.filter((s) => s.test(text, p)).map((s) => s.reading);
  if (readings.length === 0) {
    return {
      readings: [
        {
          tone: 'Sin señales claras',
          why: 'No encuentro pistas de enfado ni de cariño. Lo más probable es que sea un mensaje neutro.',
          confidence: 'baja',
        },
      ],
      advice: ASK_ADVICE,
    };
  }
  return { readings, advice: ASK_ADVICE };
}
