import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueue } from '../../../utils/queue/enqueue';
import { relive } from '../structure/relive';
import { settleFlips } from '../structure/settleFlips';

/**
 * Choose the occurrence that shows an address before any condition is decided: the one its unconditional declarations
 * select, or the first one when every declaration there is conditional. The others stop being live.
 * @param state - The state; puts the selection of the address back to its undecided facts, journaled.
 * @param id - Any occurrence of the address.
 * @returns The chosen occurrence, `id` itself at an address without a selection.
 */
export function pickInitialTwin(state: State, id: number): number {
  const plan = state.selectionAt[id];
  if (!plan) return id;
  const map = state.instanceMap[id];
  const selector = plan.occurrence < 0 ? -1 : map[plan.occurrence];
  if (selector >= 0 && state.solved[selector] !== plan.initial) {
    journalWrite(state, state.solved, selector, state.solved[selector]);
    state.solved[selector] = plan.initial;
    enqueue(state, selector);
  }
  const chosen =
    map[plan.initial.field < 0 ? plan.twins[0] : plan.initial.field];
  const flips: number[] = [];
  for (const local of plan.twins)
    if (map[local] !== chosen && state.live[map[local]])
      relive(state, map[local], flips);
  settleFlips(state, flips);
  return chosen;
}
