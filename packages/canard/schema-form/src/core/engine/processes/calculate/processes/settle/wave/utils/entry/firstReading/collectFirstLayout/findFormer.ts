import type { State } from '../../../../../../../structures/state/types/state';
import type { Arrival } from '../types/arrival';

/**
 * Find what stood before the input at a coordinate of what it brought.
 * @param state - The state; read only.
 * @param arrival - What the input brought.
 * @param local - The coordinate in the template of the root.
 * @returns The former occurrence. Undefined where nothing stood, or, below the root, a row of another template.
 */
export function findFormer(
  state: State,
  { root, occupant }: Arrival,
  local: number,
): number | undefined {
  if (occupant === undefined) return undefined;
  if (state.template[occupant] === state.template[root])
    return state.instanceMap[occupant][local];
  return state.instanceMap[root][local] === root ? occupant : undefined;
}
