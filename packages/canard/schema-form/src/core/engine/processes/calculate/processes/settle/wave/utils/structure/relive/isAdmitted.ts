import type { State } from '../../../../../../structures/state/types/state';

/**
 * Tell whether the source of a parent has a place for a child: an object source shows no rows, a list no named fields.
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
  const routes = state.template[parent]?.sourceRoutes?.get(state.local[parent]);
  if (!routes) return true;
  const source = state.stored[state.slot[parent]];
  return routes.admitsChild(source, state.kind[parent], state.pos[child]);
}
