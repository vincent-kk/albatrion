import type { ReadDecision } from '../../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../../../structures/state/utils/selections/findLiveTwin';
import { isOpened } from '../isOpened';
import { isUnconditional } from '../isUnconditional';
import type { Layout } from '../listFirstLayout';

/**
 * Tell whether a field shows at an address that had none: the input brings a value there, or a moved row a field, and
 * the parent offers the field without a condition.
 * @param state - The state; read only.
 * @param id - The field.
 * @param decide - Reads the conditions.
 * @param layout - The layout so far, the parent included.
 * @returns Whether the field shows.
 */
export function isOffered(
  state: State,
  id: number,
  decide: ReadDecision,
  layout: Layout,
): boolean {
  const isReached = holdsFieldValue(state, id) || findLiveTwin(state, id) >= 0;
  return (
    isReached &&
    isOpened(state, state.parent[id], layout) &&
    isUnconditional(state, id, decide)
  );
}
/** Tell whether the value stored at an address is a field's, not one its list shows there itself. */
function holdsFieldValue(state: State, id: number): boolean {
  const slot = state.slot[id];
  return state.stored[slot] !== undefined && !state.ownRows[slot];
}
