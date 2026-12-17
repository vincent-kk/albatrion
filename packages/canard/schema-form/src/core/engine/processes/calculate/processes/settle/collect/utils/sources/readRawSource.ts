import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { readEmptyItemPlaceholder } from '../../../../../structures/state/utils/readings/readEmptyItemPlaceholder';

/**
 * Read the public placeholder when a live scalar item's source is absent.
 * @param state - The committed state.
 * @param id - The occurrence whose source is being read.
 * @returns The live position's placeholder, when the occurrence is eligible.
 */
export function readRawSource(state: State, id: number): unknown {
  if (!state.live[id] || state.kind[id] !== LEAF) return undefined;
  return readEmptyItemPlaceholder(state, id);
}
