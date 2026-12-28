import type { State } from '../../../../../../structures/state/types/state';
import { resolveLiveItem } from '../../../../../../structures/state/utils/selections/resolveLiveItem';
import {
  MISSING_POSITION,
  NOTHING_WRITTEN,
} from '../../../constants/unwritten';
import { finishAtList } from './finishAtList';

/**
 * Find the row a rule writes to. A list has a position when it lies in the length the list was given earlier in this
 * wave, or else in the one it has; protection can still keep the row from being there.
 * @param state - The state in the reaction phase; a write that ends here gives a list without a value an empty one.
 * @param array - The list; its containers are open for the write.
 * @param position - The position.
 * @returns The occurrence of the row, or why there is none.
 */
export function reachPosition(
  state: State,
  array: number,
  position: number,
): number {
  const count = state.members[array];
  const isGiven =
    position < (state.work.writtenExtents.get(array) ?? count);
  if (isGiven && position < count)
    return resolveLiveItem(state, state.items[array]![position]);
  finishAtList(state, array);
  return isGiven ? NOTHING_WRITTEN : MISSING_POSITION;
}
