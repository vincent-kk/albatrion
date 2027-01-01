import {
  ARRAY,
  OBJECT,
  VIRTUAL,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { installInitial } from '../instances/installInitial';
import { installInitialItems } from '../instances/installInitial/installInitialItems';
import { storeHidden } from './storeHidden';

/**
 * End the rows of an array, or clear the sources of an object's children, live or not.
 * @param state - The state; journals the change.
 * @param id - The container; its own source stays.
 */
export function clearContents(state: State, id: number): void {
  if (state.kind[id] === ARRAY)
    return installInitialItems(state, id, undefined, 'keep', installInitial);
  if (state.kind[id] !== OBJECT) return;
  const map = state.contentMap[id];
  for (const [first] of state.contentTemplate[id].childByKey[
    state.contentLocal[id]
  ]!.values())
    if (state.kind[map[first]] !== VIRTUAL)
      storeHidden(state, map[first], undefined);
}
