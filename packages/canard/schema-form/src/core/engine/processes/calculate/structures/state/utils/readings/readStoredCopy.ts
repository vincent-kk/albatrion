import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../constants/copyRemoveUndefinedOptions';

/**
 * Read what an output shows for a stored value without fields below it. A stored object keeps its copy while it is
 * stored, so an unchanged value keeps its identity. Consumers may write into theirs, so rules have another one.
 * @param copies - The copies of these outputs (`State.publishedCopies`, `State.solvedCopies`); keeps a new one.
 * @param value - The stored value.
 * @returns A copy of an array or object, any other value as it is.
 */
export function readStoredCopy(
  copies: WeakMap<object, unknown>,
  value: unknown,
): unknown {
  if (typeof value !== 'object' || value === null) return value;
  const known = copies.get(value);
  if (known !== undefined) return known;
  const copy = removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS);
  copies.set(value, copy);
  return copy;
}
