import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { acceptsNullContainer } from '../../../../../../structures/state/utils/readings/acceptsNullContainer';
import { excludesContainer } from '../../../../../../structures/state/utils/readings/excludesContainer';
import { hasNullContainerSource } from '../../../../../../structures/state/utils/readings/hasNullContainerSource';

/**
 * Tell whether the source of a parent has a place for a child: null has none, an object shows no rows and a list no
 * named fields. A parent whose declarations have no type in common has none, and a position no declaration covers never
 * shows. A null whose acceptance changes in this step counts as it was read before (`turnedNulls`), and a container admits
 * only what the conditions of the step could read below it (`readExtents`).
 * @param state - The state; reads the stored source of the parent.
 * @param parent - The parent, or a negative id above the root.
 * @param child - The child.
 * @returns Whether the child may show.
 */
export function isAdmitted(
  state: State,
  parent: number,
  child: number,
): boolean {
  if (state.template[child].isUndeclared) return false;
  const extent = state.work.readExtents.get(parent);
  if (state.pos[state.slot[child]] >= (extent ?? Infinity)) return false;
  if (parent >= 0 && excludesContainer(state, parent)) return false;
  const route = state.template[parent]?.sourceRoutes?.get(state.local[parent]);
  if (!route) return true;
  if (
    hasNullContainerSource(state, parent) !== state.work.turnedNulls.has(parent)
  )
    return false;
  const written = state.work.parked.get(state.slot[parent]);
  if (written?.value === null && acceptsNullContainer(state, parent))
    return false;
  return (
    !route.isMixed || (state.kind[parent] === ARRAY) === state.pos[child] >= 0
  );
}
