import { isArray } from '@winglet/common-utils/filter';

import type { State } from '../../../../../../structures/state/types/state';
import { readShownValue } from '../../structure/readShownValue';

/**
 * Compare the rows of a list that shows, or that a position cell reads. The rows of a hidden list are compared when it
 * shows again: compared before, one number that takes the place of a hidden list would cost as much as the list is long.
 * @param state - The state.
 * @param list - The list.
 * @param compare - Compares the address of a row.
 */
export function compareRows(
  state: State,
  list: number,
  compare: (row: number) => void,
): void {
  if (!isArray(readShownValue(state, list)) && !state.watch[state.slot[list]])
    return;
  state.items[list]!.forEach(compare);
}
