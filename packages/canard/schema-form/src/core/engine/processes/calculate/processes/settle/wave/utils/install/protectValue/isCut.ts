import type { State } from '../../../../../../structures/state/types/state';
import { CUT_BY_LIST } from '../../../constants/connection';
import type { Standing } from '../../../types/standing';
import { goesOn } from './goesOn';

/**
 * Tell whether what the hidden fields at an address kept ends with a value that a rule gives there. It does unless an object
 * takes the place of an object or the value is protected. Inside a list given anew protection does not help.
 * @param state - The state before the value is stored; read only.
 * @param id - An occurrence at the address.
 * @param value - The proposal for the address.
 * @param standing - What the writes above the address left of what stood there.
 * @returns Whether the hidden fields below the address are to be listed in `severed`.
 */
export function isCut(
  state: State,
  id: number,
  value: unknown,
  standing: Standing,
): boolean {
  return (
    !goesOn(state, id, value, standing) &&
    (standing.connection === CUT_BY_LIST ||
      state.heldAt[state.slot[id]] !== state.operation)
  );
}
