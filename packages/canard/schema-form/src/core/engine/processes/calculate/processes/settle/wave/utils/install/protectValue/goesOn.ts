import { isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../../../structures/state/types/state';
import { CONNECTED, type Connection } from '../../../constants/connection';
import type { Proposal } from '../../../types/proposal';

/**
 * Tell whether an object that a rule gives goes on with the object at its address, so that the hidden fields there keep
 * their originals.
 * @param state - The state before the value is stored; read only.
 * @param id - An occurrence at the address.
 * @param value - The proposal for the address.
 * @param fresh - The objects of the proposal that replace nothing.
 * @param connection - How the container around the address relates to what stood there.
 * @returns False also for a value that is no object.
 */
export function goesOn(
  state: State,
  id: number,
  value: unknown,
  fresh: Proposal['fresh'] | undefined,
  connection: Connection,
): boolean {
  return (
    connection === CONNECTED &&
    isPlainObject(value) &&
    isPlainObject(state.stored[state.slot[id]]) &&
    !fresh?.has(value)
  );
}
