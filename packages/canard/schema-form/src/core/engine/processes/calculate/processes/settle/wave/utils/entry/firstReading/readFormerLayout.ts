import { isField } from '../../../../../../structures/graph/utils/isField';
import type { State } from '../../../../../../structures/state/types/state';

/**
 * Read what a row showed or decided before the input. A row the input ended has lost it, and `retireItem` noted it.
 * @param state - The state after the input was installed; nothing but the end of a row changed a layout since.
 * @param id - A field, a selection or a condition of the row.
 * @returns The liveness of a field, the chosen facts of a selection, the decision of a condition.
 */
export function readFormerLayout(state: State, id: number): unknown {
  const { retired } = state.work;
  if (retired.has(id)) return retired.get(id);
  return isField(state.kind[id]) ? state.live[id] : state.solved[id];
}
