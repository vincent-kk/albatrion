import {
  ARRAY,
  GATE,
  SELECTION,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { resolveSelection } from '../../../../../../structures/state/utils/selections/resolveSelection';
import { isField } from './isField';
import { isUnconditional } from './isUnconditional';
import type { WantedLayout } from './listLoans';
import { visitInstance } from './visitInstance';

/**
 * Want a row to show what no condition of its own decides. The conditions around the row are decided already and count.
 * @param state - The state after the input was installed; unchanged.
 * @param row - The row.
 * @param isNew - Whether the input added it; a moved row shows none of the fields it did not have.
 * @param wanted - Gains the layout.
 */
export function collectOpenLayout(
  state: State,
  row: number,
  isNew: boolean,
  wanted: WantedLayout,
): void {
  const withheld = isNew ? [] : withholdDecisions(state, row);
  collectOpenRow(state, row, isNew, wanted);
  for (const [id, decision] of withheld) state.solved[id] = decision;
}
/** Want the layout of one row and of the rows in it, a field after its parent. */
function collectOpenRow(
  state: State,
  row: number,
  isNew: boolean,
  wanted: WantedLayout,
): void {
  visitInstance(state, row, (id, local) => {
    const kind = state.kind[id];
    const plan = state.template[id].selections?.get(local);
    if (kind === SELECTION) wanted.set(id, resolveSelection(state, id, plan!));
    if (!isField(kind)) return;
    const parent = state.parent[id];
    const isOpen = wanted.get(parent) ?? state.live[parent];
    wanted.set(
      id,
      isOpen === true &&
        (isNew || state.live[id]) &&
        isUnconditional(state, id),
    );
    if (kind === ARRAY)
      for (const item of state.items[id]!)
        collectOpenRow(state, item, isNew, wanted);
  });
}
/** Treat every condition in a moved row as undecided for a moment, as in a row that is new. */
function withholdDecisions(state: State, row: number): [number, unknown][] {
  const withheld: [number, unknown][] = [];
  visitInstance(state, row, (id) => {
    if (state.kind[id] === GATE) {
      withheld.push([id, state.solved[id]]);
      state.solved[id] = undefined;
    } else if (state.kind[id] === ARRAY)
      for (const item of state.items[id]!)
        withheld.push(...withholdDecisions(state, item));
  });
  return withheld;
}
