import {
  ARRAY,
  SELECTION,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../../../structures/graph/utils/isField';
import type { Arrival } from '../../../../../../structures/state/types/arrival';
import type { ReadDecision } from '../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../structures/state/types/state';
import { collectOpenLayout } from './collectOpenLayout';
import { hasSameLayout } from './hasSameLayout';
import type { Layout } from './listFirstLayout';
import { readFormerDecision } from './readFormerDecision';
import { readFormerLayout } from './readFormerLayout';

/**
 * Show a row through the layout of the row that stood at its position. An inner row without a counterpart is past the
 * previous length of its own array and shows what no condition decides.
 * @param state - The state after the input was installed; read only.
 * @param row - The row.
 * @param arrival - The row that stood there and whether `row` is new.
 * @param layout - Gains what the row shows; nothing when it shows the same already.
 * @param decide - Reads the conditions around the row.
 */
export function collectPlaceLayout(
  state: State,
  row: number,
  { occupant, isNew }: Arrival,
  layout: Layout,
  decide: ReadDecision = (gate) => state.solved[gate],
): void {
  const template = state.template[row];
  if (occupant === undefined || state.template[occupant] !== template)
    return collectOpenLayout(state, row, isNew, layout, decide);
  if (hasSameLayout(state, row, occupant)) return;
  const decideHere = readFormerDecision(state, row, occupant, decide);
  const map = state.instanceMap[row];
  map.forEach((id, local) => {
    if (local >= template.count) return;
    const former = state.instanceMap[occupant][local];
    const pair = (here: number, there: number | undefined) =>
      collectPlaceLayout(
        state,
        here,
        { occupant: there, isNew },
        layout,
        decideHere,
      );
    if (state.instanceMap[id] !== map) return pair(id, former);
    const kind = state.kind[id];
    if (kind !== SELECTION && !isField(kind)) return;
    layout.set(id, readFormerLayout(state, former));
    if (kind === ARRAY)
      state.items[id]!.forEach((item, index) =>
        pair(item, state.items[former]![index]),
      );
  });
}
