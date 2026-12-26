import { inspect, isDeepStrictEqual } from 'node:util';

const spell = (value: unknown): string =>
  inspect(value, { depth: 4, breakLength: Infinity }).slice(0, 300);

/**
 * Compare what a form holds with the same thing made again.
 * @param label - What is compared and where; it starts the line of a difference.
 * @param held - What the form keeps between inputs.
 * @param rebuilt - The same made again from what it derives from.
 * @returns No line when the two are deeply equal, one line with both otherwise.
 */
export function listDifference(
  label: string,
  held: unknown,
  rebuilt: unknown,
): string[] {
  if (isDeepStrictEqual(held, rebuilt)) return [];
  return [label + ': held ' + spell(held) + ', rebuilt ' + spell(rebuilt)];
}
