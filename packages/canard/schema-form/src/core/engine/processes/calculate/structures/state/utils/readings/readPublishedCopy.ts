import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../constants/copyRemoveUndefinedOptions';
import type { FormReading } from '../../types/formReading';

/**
 * Read what the output shows for a stored value without fields below it. A stored object keeps its copy while it is
 * stored, so an unchanged value keeps its identity.
 * @param state - The form; keeps the copies.
 * @param value - The stored value.
 * @returns A copy of an array or object, any other value as it is.
 */
export function readPublishedCopy(state: FormReading, value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value;
  const known = state.publishedCopies.get(value);
  if (known !== undefined) return known;
  const copy = removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS);
  state.publishedCopies.set(value, copy);
  return copy;
}
