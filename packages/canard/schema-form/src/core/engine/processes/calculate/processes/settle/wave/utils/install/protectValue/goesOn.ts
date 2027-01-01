import { isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../../../structures/state/types/state';
import { CONNECTED } from '../../../constants/connection';
import type { Standing } from '../../../types/standing';

/**
 * Tell whether an object that a rule gives goes on with the object at its address, so that the hidden fields there keep
 * their originals. An object that waits without a field, because the place declares another type, stands there as well.
 * @param state - The state before the value is stored; read only.
 * @param id - An occurrence at the address.
 * @param value - The proposal for the address.
 * @param standing - What the writes above the address left of what stood there.
 * @returns False also for a value that is no object.
 */
export function goesOn(
  state: State,
  id: number,
  value: unknown,
  { fresh, connection }: Standing,
): boolean {
  const slot = state.slot[id];
  return (
    connection === CONNECTED &&
    isPlainObject(value) &&
    (isPlainObject(state.stored[slot]) ||
      state.unplaced[slot]?.kind === 'object') &&
    !fresh?.has(value)
  );
}
