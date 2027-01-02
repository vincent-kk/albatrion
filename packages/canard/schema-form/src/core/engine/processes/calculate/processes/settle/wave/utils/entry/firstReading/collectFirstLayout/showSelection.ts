import type {
  SelectedFacts,
  SelectionPlan,
} from '../../../../../../../structures/graph/types/selection';
import type { ReadDecision } from '../../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../../structures/state/types/state';
import { chooseByValue } from '../../../../../../../structures/state/utils/selections/chooseByValue';
import { isSelectedFacts } from '../../../../../../../structures/state/utils/selections/isSelectedFacts';
import { readWrittenSource } from '../../../../../../../structures/state/utils/selections/readWrittenSource';
import { collectOffered } from '../collectOffered';
import type { Layout } from '../listFirstLayout';
import { readFormerLayout } from '../readFormerLayout';
import type { Arrival } from '../types/arrival';

/**
 * Show the declarations selected at an address: the former ones where a field stood, else those its parent offers
 * without a condition. Where the value of the input chooses among their fields, it has chosen already.
 * @param state - The state; read only.
 * @param arrival - What the input brought.
 * @param plan - The declarations of the address. One that never changes has no occurrence and shows what it is.
 * @param stood - Whether a field stood at the address.
 * @param decide - Reads the conditions.
 * @param layout - Gains the selection.
 * @returns What is shown.
 */
export function showSelection(
  state: State,
  arrival: Arrival,
  plan: SelectionPlan,
  stood: boolean,
  decide: ReadDecision,
  layout: Layout,
): SelectedFacts {
  if (plan.occurrence < 0) return plan.initial;
  const id = arrival.map[plan.occurrence];
  const former = arrival.former?.[plan.occurrence];
  const source = readWrittenSource(state, state.slot[arrival.map[plan.twins[0]]]);
  if (stood && former !== undefined) {
    const before = readFormerLayout(state, former);
    const facts = isSelectedFacts(before) ? before : plan.initial;
    const shown = chooseByValue(facts, source);
    // A selection that never left its first facts has none of its own.
    layout.set(id, shown === facts ? before : shown);
    return shown;
  }
  const { applied } = collectOffered(state, id, plan, decide);
  const shown = chooseByValue(plan.resolve(applied), source);
  layout.set(id, shown);
  return shown;
}
