import type { State } from '../../../../../../structures/state/types/state';
import { collectFirstLayout } from './collectFirstLayout';

/** What a layout shows: liveness by field and chosen facts by selection. */
export type Layout = Map<number, unknown>;

/** The layout the conditions of an input's first step read it through. */
export interface FirstLayout {
  /** What shows, where it differs from the layout of the state. */
  readonly shown: Layout;
  /** The values the input supplies that the state holds for no field yet, by address slot. */
  readonly given: Map<number, unknown>;
}

/**
 * List where the first layout of an input differs from the layout the form has now. The conditions of the first step
 * read the input through the declarations of the places it reaches, before any of them is decided again.
 * @param state - The state after the input was installed; reads `arrivals`, `received`,
 *   `parked` and `retired`.
 * @returns The entries that differ and the values they show.
 */
export function listFirstLayout(state: State): FirstLayout {
  const layout: FirstLayout = { shown: new Map(), given: new Map() };
  const { arrivals, received } = state.work;
  for (const [row, occupant] of arrivals)
    collectFirstLayout(state, row, occupant, layout);
  for (const id of received)
    if (state.live[id]) collectFirstLayout(state, id, id, layout);
  for (const [id, shown] of layout.shown) {
    const own = typeof shown === 'boolean' ? state.live[id] : state.solved[id];
    if (own === shown) layout.shown.delete(id);
  }
  return layout;
}
