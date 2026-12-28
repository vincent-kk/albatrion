import type {
  GateCoordinate,
  SelectionContribution,
  SelectionPlan,
} from '../../../../../../structures/graph/types/selection';
import type { ReadDecision } from '../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../structures/state/types/state';
import { collectSelected } from '../../../../../../structures/state/utils/selections/collectSelected';
import { matchesGate } from '../../../../../../structures/state/utils/selections/matchesGate';

/**
 * Read which declarations offer an address while the conditions of its row are undecided.
 * @param state - The state; read only.
 * @param id - An occurrence at the address, or its selection.
 * @param plan - The declarations of the address.
 * @param decide - Reads the conditions.
 * @returns The key of the selection, its contributions, and whether some of them states a condition for the field.
 */
export function collectOffered(
  state: State,
  id: number,
  plan: SelectionPlan,
  decide: ReadDecision,
): { key: string; applied: SelectionContribution[]; isStated: boolean } {
  const instance = state.instanceMap[id];
  const holds = (guard: GateCoordinate): boolean =>
    matchesGate(state, instance, guard, decide);
  const [key, applied] = collectSelected(state, id, plan, holds);
  const isStated = applied.some(({ conditions }) =>
    conditions.some(({ appliesWhen }) => appliesWhen.every(holds)),
  );
  return { key, applied, isStated };
}
