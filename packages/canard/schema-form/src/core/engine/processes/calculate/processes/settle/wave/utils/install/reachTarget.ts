import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { ReactionPath } from '../../../../../structures/state/types/reactionPath';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../structures/state/utils/address/findLiveChild';
import { NOTHING_WRITTEN } from '../../constants/unwritten';
import { openContainer } from './openContainer';
import { reachPosition } from './position/reachPosition';

/**
 * Follow a handler's address to the occurrence it writes, live or hidden, and open the containers on the way.
 * @param state - The state in the reaction phase.
 * @param path - The address from the root.
 * @returns The occurrence, or why the write reaches none.
 */
export function reachTarget(state: State, path: ReactionPath): number {
  let id = 0;
  for (const step of path) {
    const isPosition = typeof step === 'number';
    if (!openContainer(state, id, isPosition ? ARRAY : OBJECT))
      return NOTHING_WRITTEN;
    if (isPosition) {
      id = reachPosition(state, id, step);
      if (id < 0) return id;
      continue;
    }
    const first =
      state.template[id].childByKey[state.local[id]]?.get(step)?.[0];
    if (first === undefined) return NOTHING_WRITTEN;
    const live = findLiveChild(state, id, step);
    id = live < 0 ? state.instanceMap[id][first] : live;
  }
  return id;
}
