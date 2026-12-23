import type { State } from '../../../../../../structures/state/types/state';
import { collectOpenLayout } from './collectOpenLayout';
import { collectPlaceLayout } from './collectPlaceLayout';

/** What a layout shows: liveness by field and chosen facts by selection. */
export type Layout = Map<number, unknown>;

/**
 * List where the first layout of an input differs from the layout the form has now. The first layout is the previous one,
 * by address:
 *
 * 1. A row at a position the array had shows what the row that stood there showed.
 * 2. A row the input adds past the previous length shows the fields that no condition of the row decides.
 * 3. A row the input moves past the previous length shows those of rule 2 it showed before.
 *
 * The rules hold for every array by itself, against the previous length of that array: a row inside a row that rule 1
 * covers is judged again by the list it lies in. An item inserted without a value has nothing to read and is left out.
 * All rows are compared with the form as it is, since a moved row may stand where another one did.
 * @param state - The state after the input was installed; reads `arrivals` and `retired`.
 * @returns The entries that differ.
 */
export function listFirstLayout(state: State): Layout {
  const layout: Layout = new Map();
  for (const [row, arrival] of state.work.arrivals) {
    if (!state.live[state.parent[row]]) continue;
    if (arrival.occupant === undefined)
      collectOpenLayout(state, row, arrival.isNew, layout);
    else collectPlaceLayout(state, row, arrival, layout);
  }
  for (const [id, shown] of layout) {
    const own = typeof shown === 'boolean' ? state.live[id] : state.solved[id];
    if (own === shown) layout.delete(id);
  }
  return layout;
}
