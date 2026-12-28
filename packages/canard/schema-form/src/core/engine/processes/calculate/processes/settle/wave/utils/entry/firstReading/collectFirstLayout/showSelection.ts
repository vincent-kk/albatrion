import type { SelectionPlan } from '../../../../../../../structures/graph/types/selection';
import type { ReadDecision } from '../../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../../structures/state/types/state';
import { collectOffered } from '../collectOffered';
import type { Layout } from '../listFirstLayout';
import { readFormerLayout } from '../readFormerLayout';
import type { Arrival } from '../types/arrival';
import { findFormer } from './findFormer';

/**
 * Show the declarations selected at an address: the former ones where a field stood, else those its parent offers
 * without a condition.
 * @param state - The state; read only.
 * @param arrival - What the input brought.
 * @param plan - The declarations of the address. One that never changes has no occurrence and shows what it is.
 * @param stood - Whether a field stood at the address.
 * @param decide - Reads the conditions.
 * @param layout - Gains the selection.
 */
export function showSelection(
  state: State,
  arrival: Arrival,
  plan: SelectionPlan,
  stood: boolean,
  decide: ReadDecision,
  layout: Layout,
): void {
  if (plan.occurrence < 0) return;
  const id = state.instanceMap[arrival.root][plan.occurrence];
  const former = findFormer(state, arrival, plan.occurrence);
  if (stood && former !== undefined)
    return void layout.set(id, readFormerLayout(state, former));
  const { key, applied } = collectOffered(state, id, plan, decide);
  layout.set(id, plan.resolve(key, applied));
}
