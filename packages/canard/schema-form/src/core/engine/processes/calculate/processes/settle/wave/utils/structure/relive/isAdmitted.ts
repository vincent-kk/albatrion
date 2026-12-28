import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../../structures/state/utils/readings/excludesContainer';

/**
 * Tell whether the source of a parent has a place for a child: an object shows no rows and a list no named fields.
 * What lies below a null is out of reach a step later (`readReach`), whoever wrote the null. A parent whose declarations have no type in common has none, and a position no declaration covers never
 * shows.
 * @param state - The state; reads the kind of the parent.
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
  if (parent >= 0 && excludesContainer(state, parent)) return false;
  const route = state.template[parent]?.sourceRoutes?.get(state.local[parent]);
  return (
    !route?.isMixed || (state.kind[parent] === ARRAY) === state.pos[child] >= 0
  );
}
