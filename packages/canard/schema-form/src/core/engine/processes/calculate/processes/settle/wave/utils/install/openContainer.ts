import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { matchesContainerKind } from '../../../../../structures/state/utils/readings/matchesContainerKind';
import { expandPropertyRegion } from '../../../utils/instances/expandPropertyRegion';
import { touchChildren } from '../../../utils/queue/touchChildren';

/**
 * Open a container for a write below it: one that holds another route starts empty, and a recursive property gets its
 * fields.
 * @param state - The state in the reaction phase.
 * @param id - The container.
 * @param route - The kind the address goes through, `OBJECT` or `ARRAY`.
 * @returns False when the container is protected and holds no value of that kind, such as an accepted null.
 */
export function openContainer(
  state: State,
  id: number,
  route: number,
): boolean {
  const slot = state.slot[id];
  if (
    state.heldAt[slot] === state.operation &&
    !matchesContainerKind(route, state.stored[slot])
  )
    return false;
  if (state.kind[id] !== route)
    state.installValue[id](state, id, route === ARRAY ? [] : {}, 'rule');
  if (route !== ARRAY && expandPropertyRegion(state, id))
    touchChildren(state, id);
  return true;
}
