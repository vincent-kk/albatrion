import { SELECTION } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';

/**
 * Read what a row showed before the input. A row the input ended has lost its layout, which `retireItem` noted.
 * @param state - The state after the input was installed; nothing but the end of a row changed a layout since.
 * @param id - A field or selection of the row.
 * @returns The liveness of a field, the chosen facts of a selection.
 */
export function readFormerLayout(state: State, id: number): unknown {
  const { retired } = state.work;
  if (retired.has(id)) return retired.get(id);
  return state.kind[id] === SELECTION ? state.solved[id] : state.live[id];
}
