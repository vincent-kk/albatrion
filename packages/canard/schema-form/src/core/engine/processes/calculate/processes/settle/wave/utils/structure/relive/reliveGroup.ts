import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { hasNullContainerSource } from '../../../../../../structures/state/utils/readings/hasNullContainerSource';
import { listChanged } from '../../../../utils/cells/listChanged';
import { journalWrite } from '../../../../utils/journal/journalWrite';
import { isEligible } from './isEligible';
import { recordFlip } from './recordFlip';

/**
 * Follow a change of a virtual group's liveness: it is live while its owner is and its condition (if declared) holds.
 * @param state - The mounted form; writes `live` and the commit list.
 * @param id - A virtual group occurrence.
 */
export function reliveGroup(state: State, id: number): void {
  const parent = state.parent[id];
  const on =
    state.live[parent] &&
    state.kind[parent] === OBJECT &&
    !hasNullContainerSource(state, parent) &&
    isEligible(
      state,
      state.template[id],
      state.local[id],
      state.instanceMap[id],
    );
  if (on === state.live[id]) return;
  if (state.graph.hasSourceDependentLayout) recordFlip(state, id, on);
  else {
    journalWrite(state, state.live, id, state.live[id]);
    state.live[id] = on;
  }
  listChanged(state, id);
}
