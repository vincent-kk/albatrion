import { isArray } from '@winglet/common-utils/filter';

import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';
import { readOriginal } from '../../../../structures/state/utils/readings/readOriginal';
import { copyLoadData } from '../../../../structures/state/utils/values/copyLoadData';

/**
 * Align every item of a subtree with the load data by position, as a form's first operation that is not a load
 * leaves it: an
 * item at index i reads the load data's item i at its address, whatever created it
 * in that operation (a whole write, a push, an insert). Outer items are aligned before the items inside them, so an
 * inner item reads its portion below the original its outer item has just taken. Each change is journaled.
 * @param state - The state at the end of its first operation; writes `original` of every item root in the subtree.
 * @param id - The occurrence whose subtree is aligned; the root (0) for the whole form.
 */
export function alignLoadedOriginals(state: State, id: number): void {
  if (state.kind[id] === ARRAY) {
    const data = readOriginal(state, id);
    for (const [index, item] of state.items[id]!.entries()) {
      journalWrite(state, 'original', item);
      state.original[item] = copyLoadData(isArray(data) ? data[index] : undefined);
      alignLoadedOriginals(state, item);
    }
    return;
  }
  if (state.kind[id] !== OBJECT) return;
  const instanceMap = state.contentMap[id];
  for (const child of state.contentTemplate[id].children[state.contentLocal[id]]) alignLoadedOriginals(state, instanceMap[child]);
}
