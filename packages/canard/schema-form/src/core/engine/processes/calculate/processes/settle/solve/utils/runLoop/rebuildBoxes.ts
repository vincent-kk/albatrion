import type { State } from '../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../structures/state/utils/readings/buildOutput';

/**
 * Rebuilds the marked containers produced inside a loop component, deepest first, so a container reads its rebuilt
 * children (MODEL 222: a container produced inside the component is rebuilt before a member reads it; MODEL 140, the
 * output of a container is OUT(c)). Allocates one sorted copy of `dirty` per call (at most the component's containers);
 * the depth order is not kept elsewhere, and the sort keeps the marking order between containers of equal depth.
 * @param state - The mounted state; writes `solved` of each marked container (undefined when the container is not live).
 * @param dirty - The marked containers; emptied.
 */
export function rebuildBoxes(state: State, dirty: Set<number>) {
  const list = [...dirty].sort((left, right) => state.depth[right] - state.depth[left]);
  for (const id of list)
    state.solved[id] = state.live[id] ? buildOutput(state, id) : undefined;
  dirty.clear();
}
