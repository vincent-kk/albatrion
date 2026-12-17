import { ARRAY, LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { installArray } from './installValue/installArray';
import { installLeaf } from './installValue/installLeaf';
import { installObjectValue } from './installValue/installObjectValue';

/**
 * Install a supplied source in a fixed storage layout and its declared portions.
 * @param state - The working state and operation journal.
 * @param id - The receiving occurrence.
 * @param value - The supplied value, or undefined for a clear.
 * @param whole - Whether the receiving field is supplied with a whole write.
 */
export function installValue(state: State, id: number, value: unknown, whole: boolean): void {
  if (value !== undefined) state.supplied.add(state.slot[id]);
  const kind = state.kind[id];
  if (kind === LEAF) return installLeaf(state, id, value, whole && state.formulaAt[id] !== null);
  if (kind === ARRAY) return installArray(state, id, value, whole);
  installObjectValue(state, id, value, whole, false);
}
