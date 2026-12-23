import { ARRAY_VERB_CLEAR } from '@/schema-form/core/engine/processes/calculate/processes/settle/operate/constants/arrayVerb';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { readExtent } from '../../../../../structures/state/utils/readings/readExtent';
import { editTerminalList } from '../writes/editTerminalList';
import { write } from './write';

/**
 * Clear a list field. At a branch array, a clear with items is one operation installing the empty list as the array's own
 * source: every item leaves with what it owns, its original included. At zero extent nothing happens. At a terminal field
 * the list verb rule of `editTerminalList` applies.
 * @param state - The mounted state; resets `state.verbRefusal`, which a refused verb sets again.
 * @param id - A live array occurrence, or a terminal field that accepts arrays.
 * @throws "unsupported: ..." via refuseUnsupported at a terminal field that is not live, is a virtual group or
 * accepts `object` kinds.
 */
export function clearItems(state: State, id: number) {
  state.verbRefusal = null;
  if (state.kind[id] !== ARRAY)
    return editTerminalList(state, id, ARRAY_VERB_CLEAR, (list) =>
      list.length ? [] : undefined,
    );
  if (readExtent(state, id) === 0) return;
  write(state, id, []);
}
