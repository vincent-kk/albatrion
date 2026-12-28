import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { ReactionPath } from '../../../../../structures/state/types/reactionPath';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../structures/state/utils/address/findLiveChild';
import { matchesContainerKind } from '../../../../../structures/state/utils/readings/matchesContainerKind';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { expandPropertyRegion } from '../../../utils/instances/expandPropertyRegion';
import { touchChildren } from '../../../utils/queue/touchChildren';
import { finishAtList } from './position/finishAtList';
import { hasPosition } from './position/hasPosition';

/**
 * Follow a handler's address to the occurrence it writes, live or hidden. A container on the way that holds another
 * route, or a recursive property without fields yet, opens for the write unless its value is protected.
 * @param state - The state in the reaction phase.
 * @param path - The address from the root.
 * @returns The occurrence, or undefined for a position past the length an array has or was given earlier in this wave.
 */
export function reachTarget(
  state: State,
  path: ReactionPath,
): number | undefined {
  let id = 0;
  for (const step of path) {
    const route = typeof step === 'number' ? ARRAY : OBJECT;
    if (isClosed(state, id, route)) return undefined;
    if (state.kind[id] !== route) {
      state.installValue[id](state, id, route === ARRAY ? [] : {}, 'rule');
    }
    if (typeof step === 'number') {
      if (!hasPosition(state, id, step)) {
        finishAtList(state, id);
        return undefined;
      }
      id = resolveLiveItem(state, state.items[id]![step]);
      continue;
    }
    if (expandPropertyRegion(state, id)) touchChildren(state, id);
    const first =
      state.template[id].childByKey[state.local[id]]?.get(step)?.[0];
    if (first === undefined) return undefined;
    const live = findLiveChild(state, id, step);
    id = live < 0 ? state.instanceMap[id][first] : live;
  }
  return id;
}
/** Tell a protected container that holds no value of the kind the address goes through, such as an accepted null. */
function isClosed(state: State, id: number, route: number): boolean {
  const slot = state.slot[id];
  return (
    state.heldAt[slot] === state.operation &&
    !matchesContainerKind(route, state.stored[slot])
  );
}
