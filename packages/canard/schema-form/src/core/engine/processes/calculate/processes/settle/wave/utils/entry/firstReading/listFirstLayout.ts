import type { State } from '../../../../../../structures/state/types/state';
import { collectFirstLayout } from './collectFirstLayout';
import { collectTurned } from './collectTurned';

/** What a layout shows: liveness by field and chosen facts by selection. */
export type Layout = Map<number, unknown>;

/**
 * List where the first layout of an input differs from the layout the form has now. The conditions of the first step
 * read the input through the declarations of the places it reaches, before any of them is decided again. Which
 * field an address shows is no such decision where its value tells it: a condition would read below a field that the value
 * has left already.
 * @param state - The state with the input installed and not published, so the snapshot shows the form the input found;
 *   empties `arrivals`.
 * @returns The entries that differ.
 */
export function listFirstLayout(state: State): Layout {
  const layout: Layout = new Map();
  const { arrivals } = state.work;
  if (arrivals.size > 0) arrivals.takeEach(state, collectFirstLayout, layout);
  for (const id of state.staleOccurrences.keys())
    if (state.selectionAt[id]) collectTurned(state, id, layout);
  for (const [id, shown] of layout) {
    const own = typeof shown === 'boolean' ? state.live[id] : state.solved[id];
    if (own === shown) layout.delete(id);
  }
  return layout;
}
