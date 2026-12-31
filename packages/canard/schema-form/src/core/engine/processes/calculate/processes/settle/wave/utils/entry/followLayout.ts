import type { State } from '../../../../../structures/state/types/state';
import { applyLayout } from '../structure/applyLayout';
import { storeSelections } from '../structure/storeSelections';
import { divideLeaving } from './divideLeaving';
import { divideLoaded } from './divideLoaded';
import { readDecided } from './readDecided';

/**
 * Let the fields follow the conditions just decided and divide what the input brought by them, before any of it takes a
 * default instead.
 * @param state - The state after a decision; empties `loadedContainers`.
 * @param isInput - Whether the step is the first one of the caller's input.
 */
export function followLayout(state: State, isInput: boolean): void {
  const { layoutQueue, selectedFacts, loadedContainers } = state.work;
  if (layoutQueue.size > 0 || selectedFacts.size > 0) {
    const changes = storeSelections(state);
    divideLeaving(state);
    applyLayout(state, changes, isInput);
  }
  if (loadedContainers.size > 0) loadedContainers.takeEach(state, divideLoaded, readDecided(state));
}
