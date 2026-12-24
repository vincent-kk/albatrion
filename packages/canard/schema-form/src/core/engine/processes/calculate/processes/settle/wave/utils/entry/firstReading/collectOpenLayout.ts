import type { State } from '../../../../../../structures/state/types/state';
import { collectOpenRow } from './collectOpenLayout/collectOpenRow';
import { listGates } from './collectOpenLayout/listGates';
import type { Layout } from './listFirstLayout';
import type { ReadDecision } from './readFormerDecision';

/**
 * Show what no condition of a row decides. The conditions around the row are decided already and count.
 * @param state - The state after the input was installed; read only.
 * @param row - The row.
 * @param isNew - Whether the input added it; a moved row shows none of the fields it did not have.
 * @param layout - Gains what the row shows, a field after its parent.
 * @param decide - Reads the conditions around the row.
 */
export function collectOpenLayout(
  state: State,
  row: number,
  isNew: boolean,
  layout: Layout,
  decide: ReadDecision = (gate) => state.solved[gate],
): void {
  const undecided = new Set<number>();
  // The conditions of a new row have no decision yet; a moved row brings its own.
  if (!isNew) listGates(state, row, undecided);
  const decideAround: ReadDecision = (gate) =>
    undecided.has(gate) ? undefined : decide(gate);
  collectOpenRow(state, row, isNew, decideAround, layout);
}
