import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import { hasNullContainerSource } from '../../../../structures/state/utils/readings/hasNullContainerSource';
import { recordFlip } from './relive/recordFlip';
import type { State } from '../../../../structures/state/types/state';
import { listChanged } from '../cells/listChanged';
import { markRuleTouched } from '../queue/markRuleTouched';
import { isEligible } from './isEligible';
import { journalWrite } from '../journal/journalWrite';

/**
 * Follow a change of a virtual group's liveness: it is live while its owner is and its active gate (if declared)
 * holds. A change is journaled and listed for the commit, and a group with an injection handler is marked touched.
 *
 * @param state - the mounted form; writes `live` and the commit list.
 * @param occurrence - a virtual group occurrence id.
 */
export function reliveGroup(state: State, occurrence: number) {
  const parent = state.parent[occurrence];
  const on = state.live[parent] && state.kind[parent] === OBJECT && !hasNullContainerSource(state, parent) &&
    isEligible(state, state.template[occurrence], state.local[occurrence], state.instanceMap[occurrence]);
  if (on === state.live[occurrence]) return;
  if (state.graph.hasSourceDependentLayout) recordFlip(state, occurrence, on);
  else {
    journalWrite(state, state.live, occurrence, state.live[occurrence]);
    state.live[occurrence] = on;
  }
  listChanged(state, occurrence);
  if (state.template[occurrence].injectionRules?.has(state.local[occurrence])) markRuleTouched(state, occurrence);
}
