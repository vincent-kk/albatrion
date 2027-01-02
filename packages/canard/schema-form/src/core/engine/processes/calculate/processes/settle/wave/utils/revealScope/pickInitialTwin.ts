import type { State } from '../../../../../structures/state/types/state';
import { chooseByValue } from '../../../../../structures/state/utils/selections/chooseByValue';
import { readWrittenSource } from '../../../../../structures/state/utils/selections/readWrittenSource';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueue } from '../../../utils/queue/enqueue';

/**
 * Choose the occurrence that shows an address before any condition is decided: the one its unconditional declarations
 * select, the one of the loaded value where that chooses. Where only fragments declare the address none does, and conditions
 * read what was loaded as it stands.
 * @param state - The state; puts the selection of the address back to the facts loaded data is read with, journaled.
 * @param id - Any occurrence of the address.
 * @returns The chosen occurrence, `id` itself at an address without a selection, or undefined when none shows it.
 */
export function pickInitialTwin(state: State, id: number): number | undefined {
  const plan = state.selectionAt[id];
  if (!plan) return id;
  const map = state.instanceMap[id];
  const selector = plan.occurrence < 0 ? -1 : map[plan.occurrence];
  const facts = chooseByValue(
    plan.loading,
    readWrittenSource(state, state.slot[id]),
  );
  if (selector >= 0 && state.solved[selector] !== facts) {
    journalWrite(state, 'solved', selector);
    state.solved[selector] = facts;
    enqueue(state, selector);
  }
  return facts.field < 0 ? undefined : map[facts.field];
}
