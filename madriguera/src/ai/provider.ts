import { extractJSON } from './parse';

export type AIErrorCode = 'auth' | 'rate' | 'network' | 'refused' | 'bad_reply' | 'denied' | 'api';

const MESSAGES: Record<AIErrorCode, string> = {
  auth: 'La API key no es válida. Revísala en Ajustes.',
  rate: 'Demasiadas peticiones seguidas. Espera un momento y vuelve a intentarlo.',
  network: 'No hay conexión con la IA. Revisa tu internet.',
  refused: 'La IA prefirió no responder a eso.',
  bad_reply: 'La IA respondió algo que no pude entender. Inténtalo otra vez.',
  denied: 'No diste permiso para usar Claude en esta página.',
  api: 'La IA devolvió un error. Inténtalo más tarde.',
};

export class AIError extends Error {
  constructor(
    public readonly code: AIErrorCode,
    detail?: string,
  ) {
    super(detail ? `${MESSAGES[code]} (${detail})` : MESSAGES[code]);
  }
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
}

export interface AIProvider {
  /** 'page' = Claude through the claude.ai page; 'key' = the user's own API key. */
  kind: 'page' | 'key';
  ask(prompt: string): Promise<{ text: string; usage: Usage | null }>;
}

export const MODEL = 'claude-haiku-5-5';
/** USD per million tokens for MODEL (prompts up to 100K tokens). */
export const PRICE = { input: 0.1, output: 0.5 };

export const costOf = (u: Usage): number => (u.inputTokens * PRICE.input + u.outputTokens * PRICE.output) / 1_000_000;

export async function askJSON(
  ai: AIProvider,
  prompt: string,
  onUsage?: (u: Usage) => void,
): Promise<unknown> {
  const { text, usage } = await ai.ask(prompt);
  if (usage) onUsage?.(usage);
  try {
    return extractJSON(text);
  } catch {
    throw new AIError('bad_reply');
  }
}

/** Calls the Claude API directly from the browser with the user's own key. */
export function keyProvider(apiKey: string): AIProvider {
  return {
    kind: 'key',
    async ask(prompt) {
      const { default: Anthropic } = await import('@anthropic-ai/sdk');
      const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 });
      try {
        const res = await client.messages.create({
          model: MODEL,
          max_tokens: 4000,
          output_config: { effort: 'low' },
          messages: [{ role: 'user', content: prompt }],
        });
        if (res.stop_reason === 'refusal') throw new AIError('refused');
        const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
        if (!text.trim()) throw new AIError('bad_reply');
        return { text, usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens } };
      } catch (err) {
        if (err instanceof AIError) throw err;
        if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
          throw new AIError('auth');
        }
        if (err instanceof Anthropic.RateLimitError) throw new AIError('rate');
        if (err instanceof Anthropic.APIConnectionError) throw new AIError('network');
        if (err instanceof Anthropic.APIError) throw new AIError('api', `código ${err.status ?? '?'}`);
        throw err;
      }
    },
  };
}

interface SampleFn {
  (input: string, options?: { modelTier?: 'quick' | 'default' | 'complex' }): Promise<{ text: string }>;
}

/** Uses Claude through the claude.ai page the app is published on. No key needed. */
export function pageProvider(sample: SampleFn): AIProvider {
  return {
    kind: 'page',
    async ask(prompt) {
      try {
        const { text } = await sample(prompt, { modelTier: 'quick' });
        if (!text.trim()) throw new AIError('bad_reply');
        return { text, usage: null };
      } catch (err) {
        if (err instanceof AIError) throw err;
        const code = typeof err === 'object' && err !== null && 'code' in err ? String(err.code) : '';
        if (code === 'not_granted' || code === 'sampling_disabled') throw new AIError('denied');
        if (code === 'rate_limited' || code === 'queue_overflow') throw new AIError('rate');
        if (code === 'refused') throw new AIError('refused');
        if (code === 'empty_completion' || code === 'invalid_json') throw new AIError('bad_reply');
        throw new AIError('api', code || undefined);
      }
    },
  };
}
