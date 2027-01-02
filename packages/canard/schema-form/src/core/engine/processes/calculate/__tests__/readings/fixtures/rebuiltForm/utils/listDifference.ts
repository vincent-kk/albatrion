import { inspect, isDeepStrictEqual } from 'node:util';

import { hasSameOrderedKeys } from '@/schema-form/core/engine/__tests__/fixtures/hasSameOrderedKeys';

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

/**
 * Compare a value of the form, whose keys keep their order: settle/DETAIL.md lets an output stand for another only when
 * the order agrees too.
 * @param label - As for `listDifference`.
 * @param held - The value the form keeps.
 * @param rebuilt - The value made again.
 * @returns No line when the two are equal in values and in the order of keys, one line otherwise.
 */
export function listOutputDifference(
  label: string,
  held: unknown,
  rebuilt: unknown,
): string[] {
  if (isDeepStrictEqual(held, rebuilt) && !hasSameOrderedKeys(held, rebuilt))
    return [label + ': another order of keys than ' + spell(rebuilt)];
  return listDifference(label, held, rebuilt);
}
