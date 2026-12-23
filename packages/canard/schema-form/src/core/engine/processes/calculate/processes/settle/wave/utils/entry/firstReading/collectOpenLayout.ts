import {
  ARRAY,
  GATE,
  SELECTION,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../../../structures/graph/utils/isField';
import type { State } from '../../../../../../structures/state/types/state';
import { collectOffered } from './collectOffered';
import { isUnconditional } from './isUnconditional';
import type { Layout } from './listFirstLayout';
import { visitInstance } from './visitInstance';

/**
 * Show what no condition of a row decides. The conditions around the row are decided already and count.
 * @param state - The state after the input was installed; read only.
 * @param row - The row.
 * @param isNew - Whether the input added it; a moved row shows none of the fields it did not have.
 * @param layout - Gains what the row shows, a field after its parent.
 */
export function collectOpenLayout(
  state: State,
  row: number,
  isNew: boolean,
  layout: Layout,
): void {
  const undecided = new Set<number>();
  // The conditions of a new row have no decision yet; a moved row brings its own.
  if (!isNew) listGates(state, row, undecided);
  collectOpenRow(state, row, isNew, undecided, layout);
}
/** Show the open fields of one row and of the rows in it. */
function collectOpenRow(
  state: State,
  row: number,
  isNew: boolean,
  undecided: ReadonlySet<number>,
  layout: Layout,
): void {
  visitInstance(state, row, (id, local) => {
    const kind = state.kind[id];
    if (kind === SELECTION) {
      const plan = state.template[id].selections!.get(local)!;
      const { key, applied } = collectOffered(state, id, plan, undecided);
      layout.set(id, plan.resolve(key, applied));
    }
    if (!isField(kind)) return;
    const parent = state.parent[id];
    const isOpen = layout.get(parent) ?? state.live[parent];
    layout.set(
      id,
      isOpen === true &&
        (isNew || showedBefore(state, id)) &&
        isUnconditional(state, id, undecided),
    );
    if (kind === ARRAY)
      for (const item of state.items[id]!)
        collectOpenRow(state, item, isNew, undecided, layout);
  });
}
/** Tell whether a field of a moved row showed before. In another tuple place the row is a new instance. */
function showedBefore(state: State, id: number): boolean {
  return state.live[id] || state.work.carried.has(state.slot[id]);
}
/** List the conditions of a row and of the rows in it. */
function listGates(state: State, row: number, gates: Set<number>): void {
  visitInstance(state, row, (id) => {
    if (state.kind[id] === GATE) gates.add(id);
    else if (state.kind[id] === ARRAY)
      for (const item of state.items[id]!) listGates(state, item, gates);
  });
}
