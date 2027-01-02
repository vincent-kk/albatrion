import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { installRows } from '../../../../utils/install/installValue/installRows';

/**
 * End the rows of a list in whose place the value of a child is about to put an object. The rows would come back with the list, while
 * the list itself is gone.
 */
export function endReplacedRows(state: State, id: number): void {
  for (
    let up = state.parent[id];
    up >= 0 && state.kind[up] === OBJECT;
    up = state.parent[up]
  ) {
    const source = state.stored[state.slot[up]];
    if (isPlainObject(source)) return;
    if (isArray(source)) installRows(state, up, undefined);
  }
}
