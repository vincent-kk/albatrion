import type { State } from '../../../../../structures/state/types/state';
import { applyLayout } from '../structure/applyLayout';
import { storeSelections } from '../structure/storeSelections';
import { divideLeaving } from './divideLeaving';
import { divideLoaded } from './divideLoaded';
import { takeMatching } from './divideLoaded/takeMatching';
import { readDecided } from './readDecided';

/**
 * Let the fields follow the conditions just decided and divide what the input brought by them, before any of it takes a
 * default instead.
 * @param state - The state after a decision; empties `loaded`.
 */
export function followLayout(state: State): void {
  const { layoutQueue, selected, loaded } = state.work;
  if (layoutQueue.size > 0 || selected.size > 0) {
    const changes = storeSelections(state);
    divideLeaving(state);
    applyLayout(state, changes);
  }
  divideLoaded(
    state,
    takeMatching(loaded, () => true),
    readDecided(state),
  );
}
