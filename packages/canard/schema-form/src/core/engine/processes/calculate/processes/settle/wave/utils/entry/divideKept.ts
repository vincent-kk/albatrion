import type { State } from '../../../../../structures/state/types/state';
import { divideLoaded } from './divideLoaded';
import { takeMatching } from './divideLoaded/takeMatching';
import { isKeptByField } from './isKeptByField';
import { readDecided } from './readDecided';

/**
 * Divide what the input gave to a list that was hidden or read as another type when it arrived, as it stands there. No
 * fragment applies in the rows of such a list, so a name only fragments declare is a key, and a fragment that applies as
 * the list appears takes the name without the value.
 * @param state - The state after the conditions were decided; drops the values from `loaded`.
 */
export function divideKept(state: State): void {
  const { snapshot } = state;
  const kept = takeMatching(state.work.loaded, (id) => isKeptByField(snapshot, id));
  divideLoaded(state, snapshot, kept, readDecided(state));
}
