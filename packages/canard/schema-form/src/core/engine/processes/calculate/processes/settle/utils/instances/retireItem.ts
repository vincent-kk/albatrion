import type { State } from '../../../../structures/state/types/state';
import { retireInstance } from './retireItem/retireInstance';

/**
 * End an item instance and the instances nested in it: each occurrence becomes not live, which ends its lifetime, and not solved, and its
 * external-reader registrations are removed. It leaves with its sources. The range is freed at the
 * operation's commit. A rule that threw is no longer pending, because the row that takes its number is another one, and
 * what the lists of the settlement still hold of the item leaves no trace (`SettlementWork.endedOccurrences`).
 *
 * @param state - the mounted form; appends to `retiredInstances` and journals each liveness, solved and reader change.
 * @param item - an item root occurrence id; the caller removes it from its array's list.
 */
export function retireItem(state: State, item: number): void {
  retireInstance(state, state.instanceMap[item], 0);
}
