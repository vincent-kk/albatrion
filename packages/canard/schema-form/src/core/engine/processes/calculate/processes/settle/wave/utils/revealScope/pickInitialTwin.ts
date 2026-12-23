import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { SelectionPlan } from '../../../../../structures/graph/types/selection';
import type { State } from '../../../../../structures/state/types/state';
import { matchesContainerKind } from '../../../../../structures/state/utils/readings/matchesContainerKind';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueue } from '../../../utils/queue/enqueue';
import { relive } from '../structure/relive';
import { settleFlips } from '../structure/settleFlips';

/**
 * Choose the occurrence that shows an address before any condition is decided: the one its unconditional declarations
 * select. When every declaration there is conditional, a loaded object or array is shown by the occurrence that can hold
 * it, whatever the order of the declarations, and any other value by the first one. The others stop being live.
 * @param state - The state; puts the selection of the address back to the facts loaded data is read with, journaled.
 * @param id - Any occurrence of the address.
 * @returns The chosen occurrence, `id` itself at an address without a selection.
 */
export function pickInitialTwin(state: State, id: number): number {
  const plan = state.selectionAt[id];
  if (!plan) return id;
  const map = state.instanceMap[id];
  const selector = plan.occurrence < 0 ? -1 : map[plan.occurrence];
  if (selector >= 0 && state.solved[selector] !== plan.loading) {
    journalWrite(state, state.solved, selector, state.solved[selector]);
    state.solved[selector] = plan.loading;
    enqueue(state, selector);
  }
  const { field } = plan.loading;
  const chosen = map[field < 0 ? findHolder(state, id, plan) : field];
  const flips: number[] = [];
  for (const local of plan.twins)
    if (map[local] !== chosen && state.live[map[local]])
      relive(state, map[local], flips);
  settleFlips(state, flips);
  return chosen;
}
/** Find the container among the occurrences of an address that can hold its source, or the first occurrence. */
function findHolder(
  state: State,
  id: number,
  { twins }: SelectionPlan,
): number {
  const map = state.instanceMap[id];
  const source = state.stored[state.slot[id]];
  const holds = (kind: number) =>
    kind !== LEAF && matchesContainerKind(kind, source);
  return twins.find((twin) => holds(state.kind[map[twin]])) ?? twins[0];
}
