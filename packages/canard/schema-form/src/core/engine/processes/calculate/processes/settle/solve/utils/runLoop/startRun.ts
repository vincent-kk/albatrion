import { GATE, LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { decide } from '../decide';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Starts a loop run (MODEL 222): journals the `solved` and `changedAt` of every member and produced container, puts
 * each live derived field at its held value, and leaves the run's gates undecided and suppressed.
 * @param state - The mounted state; writes `solved` of the live leaves and, through `decide`, the gates' decisions.
 * @param ids - The component's members in sweep order.
 * @param boxes - The component's produced containers.
 */
export function startRun(state: State, ids: number[], boxes: number[]) {
  for (const id of [...ids, ...boxes]) {
    journalWrite(state, state.solved, id, state.solved[id]);
    journalWrite(state, state.changedAt, id, state.changedAt[id]);
    if (state.kind[id] === LEAF && state.live[id])
      state.solved[id] = state.readAccepted[id](state, id, state.stored[state.slot[id]]);
  }
  for (const id of ids) if (state.kind[id] === GATE) decide(state, id, false);
}
