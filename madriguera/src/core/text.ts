/** Lowercase and strip accents, for keyword matching in Spanish. */
export const plain = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

export const capitalize = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Picks `n` items spread evenly, always keeping the first and the last. */
export function spread<T>(list: readonly T[], n: number): T[] {
  if (n >= list.length) return [...list];
  if (n <= 1) return list.slice(0, 1);
  const out: T[] = [];
  for (let i = 0; i < n; i += 1) {
    const item = list[Math.round((i * (list.length - 1)) / (n - 1))];
    if (item !== undefined && !out.includes(item)) out.push(item);
  }
  return out;
}

export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
