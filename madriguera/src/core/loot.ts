import { capitalize } from './text';

const SEPARATORS =
  /\n|[.;!?]+|,\s*|\s+(?:y también|y tambien|también|tambien|además|ademas|y luego|luego|ah y|ah, y|y)\s+/i;
const LEAD_IN = /^(?:ah\s+)?(?:y\s+)?(?:tengo que|hay que|debo|deberia|debería|necesito|no se|no sé|bueno|pues|tambien|también)[,\s]*/i;

/** Turns a messy brain dump into a list of short task lines, without AI. */
export function lootLocal(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(SEPARATORS)) {
    let s = raw.trim();
    let prev = '';
    while (s !== prev) {
      prev = s;
      s = s.replace(LEAD_IN, '').trim();
    }
    if (s.length < 3) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(capitalize(s));
  }
  return out;
}
