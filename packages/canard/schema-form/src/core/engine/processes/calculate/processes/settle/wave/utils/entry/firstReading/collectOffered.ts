import type {
  GateCoordinate,
  SelectionContribution,
  SelectionPlan,
} from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { isOwnCondition } from '../../../../../../structures/state/utils/readings/isOwnCondition';
import { collectSelected } from '../../../../../../structures/state/utils/selections/collectSelected';
import { matchesGate } from '../../../../../../structures/state/utils/selections/matchesGate';

/**
 * Read which declarations offer an address while the conditions of its row are undecided. A declaration inside a list
 * also carries the condition of the list, which holds wherever the row is asked about.
 * @param state - The state; read only.
 * @param id - An occurrence at the address, or its selection.
 * @param plan - The declarations of the address.
 * @param undecided - Conditions whose decision does not count.
 * @returns The key of the selection, its contributions, and whether some of them states a condition for the field.
 */
export function collectOffered(
  state: State,
  id: number,
  plan: SelectionPlan,
  undecided: ReadonlySet<number>,
): { key: string; applied: SelectionContribution[]; isStated: boolean } {
  const instance = state.instanceMap[id];
  const holds = (guard: GateCoordinate): boolean => {
    const gate = instance[guard.occurrence];
    if (!guard.negated && isShownParent(state, instance[plan.twins[0]], gate))
      return true;
    return !undecided.has(gate) && matchesGate(state, instance, guard);
  };
  const [key, applied] = collectSelected(state, id, plan, holds);
  const isStated = applied.some(({ conditions }) =>
    conditions.some(({ appliesWhen }) => appliesWhen.every(holds)),
  );
  return { key, applied, isStated };
}
/** Tell whether a condition belongs to a field around the address. */
function isShownParent(state: State, field: number, gate: number): boolean {
  for (let up = state.parent[field]; up >= 0; up = state.parent[up])
    if (isOwnCondition(state, up, gate)) return true;
  return false;
}
