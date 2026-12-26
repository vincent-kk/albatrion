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
 * 2. A row the input adds or moves past the previous length shows the fields that no condition of the row decides there,
 *    also those that were hidden where the row stood. A name the row brought as a key of its own is read as the key.
 * 3. Nothing shows below a container whose previous declarations could not read it as one.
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
