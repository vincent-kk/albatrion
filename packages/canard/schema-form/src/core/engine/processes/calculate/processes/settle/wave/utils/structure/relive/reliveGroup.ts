import { OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { closesFields } from '../../../../../../structures/state/utils/readings/closesFields';
import { listChanged } from '../../../../utils/cells/listChanged';
import { recordFlip } from '../../../../utils/lifetimes/recordFlip';
import { isEligible } from './isEligible';

/**
 * Follow a change of a virtual group's liveness: it is live while its owner is and its condition (if declared) holds.
 * @param state - The mounted form; writes `live` and the commit list.
 * @param id - A virtual group occurrence.
 */
export function reliveGroup(state: State, id: number): void {
  const parent = state.parent[id];
  const isOn =
    state.live[parent] &&
    state.kind[parent] === OBJECT &&
    !closesFields(state, parent) &&
    isEligible(
      state,
      state.template[id],
      state.local[id],
      state.instanceMap[id],
    );
  if (isOn === state.live[id]) return;
  recordFlip(state, id, isOn);
  listChanged(state, id);
}
