import { isSameValueZero } from '@winglet/common-utils/lib';

import { FLAG, VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../structures/graph/utils/isField';
import type { State } from '../../../../structures/state/types/state';
import { readPayload } from '../../../../structures/state/utils/readings/readPayload';
import { findLiveTwin } from '../../../../structures/state/utils/selections/findLiveTwin';

/**
 * Collect the fields whose reading the last operation may have changed, from the computing part's own lists: the
 * occurrences its commit published (a flag stands for its field, found through its template) and the slots whose
 * stored source differs from the value at their first touch (a slot is the first field occurrence at its address).
 * Cost follows those lists.
 * @param state - The core state after the operation.
 * @returns Changed occurrences in first-reach order, using the live twin at each selected address.
 */
export function collectChanged(state: State): Set<number> {
  const seen = new Set(state.readingCandidates);
  for (const at of state.lastNotify) {
    const id = state.kind[at] === FLAG ? state.instanceMap[at][state.template[at].owner[state.local[at]]] : at;
    if (hasReading(state.kind[id])) seen.add(id);
  }
  const touched = state.sourceTouched;
  for (let touchedIndex = 0; touchedIndex < touched.length; touchedIndex++) {
    const slot = touched[touchedIndex];
    const before = state.sourceBefore[touchedIndex];
    const now = readPayload(state, slot);
    if (!isSameValueZero(now, before) && hasReading(state.kind[slot])) seen.add(slot);
  }
  if (!state.graph.contractGates) return seen;
  const readings = new Set<number>();
  for (const id of seen) {
    const live = state.template[id].selections?.has(state.local[id]) ? findLiveTwin(state, id) : id;
    readings.add(live < 0 ? id : live);
  }
  return readings;
}

/** A virtual group is read like a field although it holds no value of its own. */
function hasReading(kind: number): boolean {
  return isField(kind) || kind === VIRTUAL;
}
