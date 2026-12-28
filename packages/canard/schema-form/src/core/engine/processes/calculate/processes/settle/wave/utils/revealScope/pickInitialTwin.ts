import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueue } from '../../../utils/queue/enqueue';
import { type LayoutStep, relive } from '../structure/relive';
import { settleFlips } from '../structure/settleFlips';

/**
 * Choose the occurrence that shows an address before any condition is decided: the one its unconditional declarations
 * select. Where only fragments declare the address none does, and conditions read what was loaded as it stands. The
 * others stop being live.
 * @param state - The state; puts the selection of the address back to the facts loaded data is read with, journaled.
 * @param id - Any occurrence of the address.
 * @returns The chosen occurrence, `id` itself at an address without a selection, or undefined when none shows it.
 */
export function pickInitialTwin(state: State, id: number): number | undefined {
  const plan = state.selectionAt[id];
  if (!plan) return id;
  const map = state.instanceMap[id];
  const selector = plan.occurrence < 0 ? -1 : map[plan.occurrence];
  if (selector >= 0 && state.solved[selector] !== plan.loading) {
    journalWrite(state, 'solved', selector);
    state.solved[selector] = plan.loading;
    enqueue(state, selector);
  }
  const { field } = plan.loading;
  const step: LayoutStep = { isInput: true, flips: [] };
  for (const local of plan.twins)
    if (local !== field && state.live[map[local]])
      relive(state, map[local], step);
  settleFlips(state, step.flips);
  return field < 0 ? undefined : map[field];
}
