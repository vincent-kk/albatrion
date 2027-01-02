import type { State } from '../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../structures/state/utils/selections/findLiveTwin';

/**
 * Tell whether a live field reads a declared name. A caller's write to any other name stays with the object.
 * @param state - The state; reads liveness, before the layout step for a write and after it for a field that appears.
 * @param child - The first occurrence at the name.
 * @returns Whether some field at the address is live.
 */
export function isShownName(state: State, child: number): boolean {
  return findLiveTwin(state, child) >= 0;
}
