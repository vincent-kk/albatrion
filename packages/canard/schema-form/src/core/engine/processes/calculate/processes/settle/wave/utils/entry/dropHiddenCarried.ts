import type { State } from '../../../../../structures/state/types/state';
import { measureReach } from '../structure/measureReach';

/**
 * End the continuation of the fields of a moved row that their place in the new row hides: they appear anew later, also to
 * their rules. A field goes on waiting while its container waits as well, and while the conditions of the step could not read
 * as far as its row.
 * @param state - The state after the fields of a layout step followed their conditions, before it is published; shortens
 *   `carried`, which has lost the fields the step showed.
 */
export function dropHiddenCarried(state: State): void {
  const { carried, reaches } = state.work;
  for (const id of carried.keys()) {
    const parent = state.parent[id];
    const isWaiting = state.live[parent]
      ? state.pos[id] >=
        (reaches.get(parent) ?? measureReach(state.snapshot, parent))
      : carried.has(state.slot[parent]);
    if (!isWaiting) carried.delete(id);
  }
}
