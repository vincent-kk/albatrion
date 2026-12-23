import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { divideRecord } from '../../../utils/install/divideRecord';

/**
 * Divide the records an input loaded, once their layout is decided. A record read under another type stays whole, and so
 * does one at an address nothing declares for now: it is kept for the branch it was written under.
 * @param state - The state; `loaded` keeps the objects that are not divided yet.
 * @param isDecided - Tells whether an object is divided by the layout it has now.
 */
export function divideLoaded(
  state: State,
  isDecided: (id: number) => boolean,
): void {
  const { loaded } = state.work;
  const waiting = loaded.filter((id) => !isDecided(id));
  for (const id of loaded) {
    if (!isDecided(id)) continue;
    const live = findLiveTwin(state, id);
    if (live === id || (live < 0 && isDeclaredPlace(state, id)))
      divideRecord(state, id);
  }
  loaded.length = 0;
  loaded.push(...waiting);
}
/** Tell whether every hidden step down to an object is offered by a declaration that applies. */
function isDeclaredPlace(state: State, id: number): boolean {
  for (let at = id; at >= 0 && !state.live[at]; at = state.parent[at])
    if (!isReservedName(state, at)) return false;
  return true;
}
