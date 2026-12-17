import { FLAG } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { markChanged } from '../../utils/cells/markChanged';
import { relive } from '../../utils/presence/relive';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Publishes the decision of a flag or gate in the solved state. A flag's change is published at commit; a gate's
 * change relives the fields it gates at once, since their layout follows the decision (MODEL Selection).
 * Journals `solved` and `changedAt` and stamps `changedAt` with the current revision.
 * @param state - The mounted state.
 * @param occurrence - A flag or gate occurrence.
 * @param result - The decision just computed.
 * @returns Whether the decision changed.
 */
export function decide(state: State, occurrence: number, result: boolean): boolean {
  if (result === state.solved[occurrence]) return false;
  journalWrite(state, state.solved, occurrence, state.solved[occurrence]);
  journalWrite(state, state.changedAt, occurrence, state.changedAt[occurrence]);
  state.solved[occurrence] = result;
  state.changedAt[occurrence] = state.revision;
  if (state.kind[occurrence] === FLAG) markChanged(state, occurrence);
  else {
    const template = state.template[occurrence];
    const instanceMap = state.instanceMap[occurrence];
    for (const field of template.gated[state.local[occurrence]]) relive(state, instanceMap[field]);
  }
  return true;
}
