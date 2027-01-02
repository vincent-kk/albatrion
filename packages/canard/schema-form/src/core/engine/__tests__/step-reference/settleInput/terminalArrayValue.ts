import { isArray } from '@winglet/common-utils/filter';

import type { ArrayVerb, Value } from '../types';

/**
 * Compute a terminal array verb's whole replacement from its opaque source.
 * @param source - Source of the terminal array field.
 * @param verb - Public verb presented to the field.
 * @returns New source, or undefined for a verb outside the installed extent.
 */
export function terminalArrayValue(
  source: Value,
  verb: ArrayVerb,
): Value[] | undefined {
  const items = isArray(source) ? source : [];
  const length = items.length;
  if (verb.kind === 'push') return [...items, verb.value];
  if (verb.kind === 'pop') return length ? items.slice(0, -1) : undefined;
  if (verb.kind === 'clear') return length ? [] : undefined;
  const { index } = verb;
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index > length ||
    (index === length && verb.kind !== 'insert')
  )
    return undefined;
  const next = items.slice();
  if (verb.kind === 'insert') next.splice(index, 0, verb.value);
  else if (verb.kind === 'remove') next.splice(index, 1);
  else next[index] = verb.value;
  return next;
}
