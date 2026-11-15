import { describe, expect, it } from 'vitest';
import { extractJSON } from './parse';
import { AIError, askJSON, costOf, pageProvider, type AIProvider } from './provider';
import { aiCook, aiEstimate, aiLoot, aiScribe, aiSniff, aiSplit } from './tools';

const fake = (text: string): AIProvider => ({
  kind: 'key',
  ask: async () => ({ text, usage: { inputTokens: 1000, outputTokens: 2000 } }),
});

describe('leer respuestas de la IA (crítica 1: tolerar formatos imperfectos)', () => {
  it('acepta JSON limpio, con vallas de código o con texto alrededor', () => {
    expect(extractJSON('{"a":1}')).toEqual({ a: 1 });
    expect(extractJSON('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJSON('Claro, aquí tienes:\n{"a":1}\nEspero que sirva')).toEqual({ a: 1 });
  });

  it('convierte una respuesta ilegible en un error con mensaje claro', async () => {
    await expect(askJSON(fake('no sé'), 'x')).rejects.toMatchObject({ code: 'bad_reply' });
  });

  it('cuenta el gasto', async () => {
    let usd = 0;
    await askJSON(fake('{}'), 'x', (u) => (usd += costOf(u)));
    expect(usd).toBeCloseTo((1000 * 0.1 + 2000 * 0.5) / 1_000_000);
  });
});

describe('cada herramienta valida lo que devuelve la IA', () => {
  it('trocear', async () => {
    expect(await aiSplit(fake('{"steps":["Abrir libro"," ","Leer"]}'), 't', [], 3)).toEqual(['Abrir libro', 'Leer']);
    await expect(aiSplit(fake('{"steps":[]}'), 't', [], 3)).rejects.toBeInstanceOf(AIError);
    await expect(aiSplit(fake('{"pasos":["a"]}'), 't', [], 3)).rejects.toBeInstanceOf(AIError);
  });

  it('reescribir', async () => {
    expect(await aiScribe(fake('{"rewritten":" Hola. "}'), 't', 'x')).toBe('Hola.');
    await expect(aiScribe(fake('{"rewritten":""}'), 't', 'x')).rejects.toBeInstanceOf(AIError);
  });

  it('tono: varias lecturas y confianza saneada', async () => {
    const r = await aiSniff(
      fake('{"readings":[{"tone":"Seco","why":"corto","confidence":"altísima"},{"tone":"Prisa","why":"x","confidence":"media"}],"advice":"Pregunta"}'),
      't',
    );
    expect(r.readings.map((x) => x.confidence)).toEqual(['baja', 'media']);
    await expect(aiSniff(fake('{"readings":[]}'), 't')).rejects.toBeInstanceOf(AIError);
  });

  it('estimar: suma las partes válidas', async () => {
    const e = await aiEstimate(fake('{"parts":[{"label":"a","minutes":10},{"label":"b","minutes":-1},{"label":"c","minutes":5.4}],"note":"n"}'), 't', 5, 2);
    expect(e.total).toBe(15);
    expect(e.parts).toHaveLength(2);
  });

  it('vaciar la cabeza: descarta grupos vacíos', async () => {
    const g = await aiLoot(fake('{"groups":[{"name":"Casa","tasks":["Barrer"]},{"name":"Nada","tasks":[]}]}'), 't');
    expect(g).toEqual([{ name: 'Casa', tasks: ['Barrer'] }]);
  });

  it('cocinar: rellena lo que falte', async () => {
    const r = await aiCook(fake('{"name":"Tortilla","steps":["Batir"]}'), 'huevos', 'poca');
    expect(r).toMatchObject({ name: 'Tortilla', minutes: 15, tip: '', missing: [] });
  });
});

describe('IA de la página (sin API key)', () => {
  it('pasa el texto y traduce los errores de la plataforma', async () => {
    const ok = pageProvider(async () => ({ text: '{"steps":["a"]}' }));
    expect(await aiSplit(ok, 't', [], 3)).toEqual(['a']);
    const denied = pageProvider(async () => {
      throw { code: 'not_granted', message: 'x' };
    });
    await expect(denied.ask('x')).rejects.toMatchObject({ code: 'denied' });
    const busy = pageProvider(async () => {
      throw { code: 'rate_limited', message: 'x' };
    });
    await expect(busy.ask('x')).rejects.toMatchObject({ code: 'rate' });
  });
});
