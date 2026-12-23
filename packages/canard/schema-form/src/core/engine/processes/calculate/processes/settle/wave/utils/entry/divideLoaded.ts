import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { divideRecord } from '../../../utils/install/divideRecord';

/**
 * Divide the records an input loaded, now that its layout is decided. A record read under another type stays whole, and
 * so does one at an address nothing declares for now: it is kept for the branch it was written under.
 * @param state - The state after a layout step; empties `loaded`.
 */
export function divideLoaded(state: State): void {
  for (const id of state.work.loaded) {
    const live = findLiveTwin(state, id);
    if (live === id || (live < 0 && isDeclaredPlace(state, id)))
      divideRecord(state, id);
  }
  state.work.loaded.length = 0;
}
/** Tell whether every hidden step down to an object is offered by a declaration that applies. */
function isDeclaredPlace(state: State, id: number): boolean {
  for (let at = id; at >= 0 && !state.live[at]; at = state.parent[at])
    if (!isReservedName(state, at)) return false;
  return true;
}
