import type { State } from '../../../../../../structures/state/types/state';
import { isProtected } from '../../../../utils/install/isProtected';
import { CUT_BY_LIST } from '../../../constants/connection';
import type { Standing } from '../../../types/standing';
import { goesOn } from './goesOn';

/**
 * Tell whether a container does not go on with what stood at its address when a rule gives it a value: it goes on when an
 * object takes the place of an object or when it is protected. Inside a list given anew nothing does. What a place in it
 * that does not show has after the step depends on this answer alone (`takePortions`).
 * @param state - The state before the value is stored; read only.
 * @param id - An occurrence at the address.
 * @param value - The proposal for the address.
 * @param standing - What the writes above the address left of what stood there.
 * @returns Whether the container is cut.
 */
export function isCut(
  state: State,
  id: number,
  value: unknown,
  standing: Standing,
): boolean {
  return (
    !standing.isEdited &&
    !goesOn(state, id, value, standing) &&
    (standing.connection === CUT_BY_LIST || !isProtected(state, id))
  );
}
