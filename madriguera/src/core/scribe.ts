import { capitalize, splitSentences } from './text';

export type ToneId = 'profesional' | 'amable' | 'directo' | 'neutral' | 'vinetas' | 'facil';

export const TONES: readonly { id: ToneId; label: string; prompt: string }[] = [
  { id: 'profesional', label: 'Más profesional', prompt: 'profesional y ejecutivo' },
  { id: 'amable', label: 'Más amable', prompt: 'amable, cordial y empático' },
  { id: 'directo', label: 'Directo y breve', prompt: 'directo, breve y al grano' },
  { id: 'neutral', label: 'Sin drama (objetivo)', prompt: 'menos emocional, objetivo y neutral' },
  { id: 'vinetas', label: 'En viñetas', prompt: 'una lista estructurada en viñetas' },
  { id: 'facil', label: 'Fácil de leer', prompt: 'sencillo, con frases cortas y fáciles de leer' },
];

const FILLERS = /\b(oye|o sea|bueno|pues|la verdad|como que|en plan|tipo|básicamente|basicamente|literalmente|eh|mmm)\b[,]?\s*/gi;
const INTENSIFIERS = /\b(súper|super|muy|demasiado|totalmente|absolutamente|increíblemente|increiblemente|mil)\s+/gi;
const INFORMAL: readonly [RegExp, string][] = [
  [/\breventad[oa]\b/gi, 'muy cansado'],
  [/\bmil cosas\b/gi, 'mucho trabajo'],
  [/\bno voy a poder\b/gi, 'no podré'],
  [/\blo vemos\b/gi, 'lo revisamos'],
  [/\bok\b/gi, 'de acuerdo'],
];

function tidy(s: string): string {
  const t = s.replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
  return capitalize(t);
}

function ensureStop(s: string): string {
  return /[.!?…]$/.test(s) ? s : `${s}.`;
}

/**
 * Basic rewrite without AI: removes filler words and reshapes the text. It
 * cleans and formats; it cannot really change the tone the way the AI can.
 */
export function scribeLocal(text: string, tone: ToneId): string {
  const clean = text.replace(FILLERS, '');
  const sentences = splitSentences(clean).map(tidy).filter(Boolean);
  switch (tone) {
    case 'vinetas':
      return sentences
        .flatMap((s) => s.split(/\s+(?:y|porque|pero)\s+/i))
        .map((s) => `• ${tidy(s.replace(/[.]+$/, ''))}`)
        .join('\n');
    case 'facil':
      return sentences
        .flatMap((s) => s.split(/,\s+(?=y|pero|porque)|\s+(?=porque|pero)\s*/i))
        .map((s) => ensureStop(tidy(s.replace(/[.,]+$/, ''))))
        .join('\n');
    case 'directo':
      return sentences
        .map((s) => ensureStop(tidy(s.replace(INTENSIFIERS, '').replace(/[.]+$/, ''))))
        .join(' ');
    case 'neutral':
      return sentences
        .map((s) => s.replace(INTENSIFIERS, '').replace(/[!¡]+/g, '').replace(/\?{2,}/g, '?'))
        .map((s) => (s === s.toUpperCase() ? capitalize(s.toLowerCase()) : s))
        .map((s) => ensureStop(tidy(s.replace(/[.]+$/, ''))))
        .join(' ');
    case 'profesional': {
      const body = sentences
        .map((s) => INFORMAL.reduce((acc, [re, to]) => acc.replace(re, to), s.replace(INTENSIFIERS, '')))
        .map((s) => ensureStop(tidy(s.replace(/[.]+$/, ''))))
        .join(' ');
      return `Hola:\n\n${body}\n\nUn saludo.`;
    }
    case 'amable': {
      const body = sentences.map((s) => ensureStop(s.replace(/[.]+$/, ''))).join(' ');
      return `¡Hola! Espero que estés bien.\n\n${body}\n\n¡Muchas gracias!`;
    }
  }
}
