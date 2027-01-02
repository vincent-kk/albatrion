import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { collectSource } from '../../../../structures/state/utils/readings/collectSource';

/**
 * Read the stored value an input compares its emission with (contract `Calculator.readStored`): the field's collected
 * source with the caller's empty-item value at each empty item inside it (`collectSource`), and that value for an item
 * with no stored value.
 * @param state - The core state.
 * @param id - A live field occurrence.
 * @param emptyItem - The value that stands for an item with no stored value.
 * @returns The stored value.
 */
export function readStoredItem(state: State, id: number, emptyItem: unknown): unknown {
  const stored = collectSource(state, id, emptyItem);
  return stored === undefined && id !== 0 && state.kind[state.parent[id]] === ARRAY ? emptyItem : stored;
}
