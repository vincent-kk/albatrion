import type { State } from '../../../../structures/state/types/state';
import { copyLoadData } from '../../../../structures/state/utils/values/copyLoadData';
import { activate } from './activate';
import { installInitial } from './installInitial';
import { instantiateItem } from './instantiateItem';
import { listOpenRow } from './listOpenRow';

/**
 * Create a fresh item instance of an array, holding its supplied source and original data; it is not yet live.
 *
 * @param state - the mounted form; allocates the instance, stores its sources and queues its derived occurrences.
 * @param array - an array occurrence id whose item template exists at `position`.
 * @param value - the source the item takes.
 * @param original - the value that created the item, or undefined when a whole write or template shift did.
 * @param position - the index the item will take in the array, which selects the prefix or tail template.
 * @returns the occurrence id of the new item root.
 */
export function createItem(
  state: State,
  array: number,
  value: unknown,
  original: unknown,
  position: number,
): number {
  const map = instantiateItem(state, array, position);
  //: items nested in a slot created without original data have none either.
  installInitial(
    state,
    map[0],
    value,
    original === undefined ? 'drop' : 'take',
  );
  listOpenRow(state, map[0]);
  state.original[map[0]] = copyLoadData(original);
  activate(state, state.template[map[0]], map);
  return map[0];
}
