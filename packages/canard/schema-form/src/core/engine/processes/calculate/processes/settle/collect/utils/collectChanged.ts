import { isSameValueZero } from '@winglet/common-utils/lib';

import { VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../structures/graph/utils/isField';
import { IS_PRESENTATION } from '../../../../structures/graph/constants/presentationKinds';
import type { State } from '../../../../structures/state/types/state';
import { readPayload } from '../../../../structures/state/utils/readings/readPayload';
import { findLiveTwin } from '../../../../structures/state/utils/selections/findLiveTwin';

/**
 * Collect the fields whose reading the last operation may have changed, from the computing part's own lists: the
 * occurrences its commit published (a presentation rule stands for its field, found through its template) and the slots whose
 * stored source differs from the value at their first touch (a slot is the first field occurrence at its address).
 * Cost follows those lists.
 * @param state - The core state after the operation.
 * @returns Changed occurrences in first-reach order, using the live twin at each selected address.
 */
export function collectChanged(state: State): Set<number> {
  const seen = new Set<number>();
  for (const id of state.readingCandidates)
    seen.add(state.live[id] ? id : readShownTwin(state, id));
  for (const at of state.lastNotify) {
    const id = IS_PRESENTATION[state.kind[at]] ? state.instanceMap[at][state.template[at].owner[state.local[at]]] : at;
    if (hasReading(state.kind[id]))
      seen.add(state.live[id] ? id : readShownTwin(state, id));
  }
  const touched = state.touchedSlots;
  for (let touchedIndex = 0; touchedIndex < touched.length; touchedIndex++) {
    const slot = touched[touchedIndex];
    const before = state.formerSources[touchedIndex];
    const now = readPayload(state, slot);
    if (!isSameValueZero(now, before) && hasReading(state.kind[slot]))
      seen.add(state.live[slot] ? slot : readShownTwin(state, slot));
  }
  return seen;
}

/** Find the field that shows at the address of one that does not; the hidden one itself where none does. */
function readShownTwin(state: State, id: number): number {
  if (!state.template[id].selections?.has(state.local[id])) return id;
  const live = findLiveTwin(state, id);
  return live < 0 ? id : live;
}

/** A virtual group is read like a field although it holds no value of its own. */
function hasReading(kind: number): boolean {
  return isField(kind) || kind === VIRTUAL;
}
