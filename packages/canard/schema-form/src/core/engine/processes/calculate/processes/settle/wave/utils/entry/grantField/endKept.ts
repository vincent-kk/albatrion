import { isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../../../structures/state/types/state';
import { endWaiting } from '../../../../utils/install/endWaiting';
import { endObject } from './endObject';

/**
 * End what an address kept where a field appears that cannot read it and another value takes the place, as an input that writes the value
 * there does. An object that takes the place of an object goes on.
 * @param state - The state in the layout step, before the new value is stored; journals the cleared sources.
 * @param id - An occurrence at the address.
 * @param kept - What the address kept.
 * @param value - What takes the place; undefined for nothing, also where the container around does not go on.
 */
export function endKept(
  state: State,
  id: number,
  kept: unknown,
  value: unknown,
): void {
  if (isPlainObject(kept) && !isPlainObject(value)) endObject(state, id);
  endWaiting(state, id, value);
}
