import type { ReadDecision } from '../../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../../structures/state/types/state';
import { isOpened } from '../isOpened';
import { isUnconditional } from '../isUnconditional';
import type { Layout } from '../listFirstLayout';

/**
 * Tell whether a field shows at an address that had none: a value stands there, and the parent offers the field without a
 * condition. A field without a value reads the same as none.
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
  return (
    state.stored[state.slot[id]] !== undefined &&
    isOpened(state, state.parent[id], layout) &&
    isUnconditional(state, id, decide)
  );
}
