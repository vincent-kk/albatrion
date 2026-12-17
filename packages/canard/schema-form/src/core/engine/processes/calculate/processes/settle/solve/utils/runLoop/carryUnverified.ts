import { GATE } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';

/**
 * Carries on the work list the members a loop run processes (gates and live derived fields) that it did not verify in
 * this revision (a candidate reached without a verification stays pending).
 * @param state - The mounted state; appends to `pending`.
 * @param ids - The component's members in sweep order.
 * @param rev - The revision of the run.
 */
export function carryUnverified(state: State, ids: number[], rev: number) {
  for (const id of ids)
    if (
      (state.kind[id] === GATE || state.live[id]) &&
      state.verifiedAt[id] !== rev
    )
      state.pending.push(id);
}
