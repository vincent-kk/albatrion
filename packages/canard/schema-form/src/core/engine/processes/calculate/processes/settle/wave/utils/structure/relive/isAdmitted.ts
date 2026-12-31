import type { State } from '../../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../../structures/state/utils/readings/excludesContainer';

/**
 * Tell whether a parent has a place for a child. A parent whose declarations have no type in common has none, and a position no
 * declaration covers never shows. What lies below a null is out of reach a step later (`readReach`), whoever wrote the null.
 * @param state - The state; reads the types that apply to the parent.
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
  return parent < 0 || !excludesContainer(state, parent);
}
