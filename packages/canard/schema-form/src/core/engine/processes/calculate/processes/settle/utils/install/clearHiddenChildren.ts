import { VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { isShownName } from './isShownName';
import { storeHidden } from './storeHidden';

/**
 * Take the originals of an object's hidden children away with the object: a write left it without an object value.
 * @param state - The state; journals the cleared sources.
 * @param id - The object.
 */
export function clearHiddenChildren(state: State, id: number): void {
  const map = state.contentMap[id];
  for (const [first] of state.contentTemplate[id].childByKey[
    state.contentLocal[id]
  ]!.values())
    if (state.kind[map[first]] !== VIRTUAL && !isShownName(state, map[first]))
      storeHidden(state, map[first], undefined);
}
