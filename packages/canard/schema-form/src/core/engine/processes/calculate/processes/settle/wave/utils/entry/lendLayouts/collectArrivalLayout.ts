import {
  ARRAY,
  SELECTION,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Arrival } from '../../../../../../structures/state/types/arrival';
import type { State } from '../../../../../../structures/state/types/state';
import { collectOpenLayout } from './collectOpenLayout';
import { isField } from './isField';
import type { WantedLayout } from './listLoans';
import type { ReadEntry } from './readEntryState';
import { visitInstance } from './visitInstance';

/**
 * Want a row to show the layout of the row that stood at its position. An inner row without a counterpart is past the
 * previous length of its own array: a new one shows what no condition decides, a moved one shows nothing.
 * @param state - The state after the input was installed; read only.
 * @param row - The row.
 * @param arrival - The row that stood there and whether `row` is new.
 * @param readEntry - Reads the former row as the input found it.
 * @param wanted - Gains the layout.
 */
export function collectArrivalLayout(
  state: State,
  row: number,
  { occupant, isNew }: Arrival,
  readEntry: ReadEntry,
  wanted: WantedLayout,
): void {
  const template = state.template[row];
  if (occupant === undefined || state.template[occupant] !== template) {
    if (isNew) collectOpenLayout(state, row, true, wanted);
    else hideRow(state, row, wanted);
    return;
  }
  state.instanceMap[row].forEach((id, local) => {
    if (local >= template.count) return;
    const former = state.instanceMap[occupant][local];
    const pair = (here: number, there: number | undefined) =>
      collectArrivalLayout(
        state,
        here,
        { occupant: there, isNew },
        readEntry,
        wanted,
      );
    if (state.template[id] !== template) return pair(id, former);
    const kind = state.kind[id];
    if (kind === SELECTION) wanted.set(id, readEntry('solved', former));
    if (!isField(kind)) return;
    wanted.set(id, readEntry('live', former));
    if (kind === ARRAY)
      state.items[id]!.forEach((item, index) =>
        pair(item, state.items[former]![index]),
      );
  });
}
/** Want a row and everything in it to show nothing. */
function hideRow(state: State, row: number, wanted: WantedLayout): void {
  visitInstance(state, row, (id) => {
    if (isField(state.kind[id])) wanted.set(id, false);
    if (state.kind[id] === ARRAY)
      for (const item of state.items[id]!) hideRow(state, item, wanted);
  });
}
