import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { ReadDecision } from '../../../../../structures/state/types/readDecision';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';

/**
 * Tell whether every hidden step down to a container is offered by a declaration that applies. What was written to any
 * other place is kept as it is for the branch it was written under.
 * @param state - The form; reads liveness and the decided conditions.
 * @param id - The container.
 * @param read - Reads the conditions when they are not the ones in effect.
 * @returns Whether its place is declared now.
 */
export function isDeclaredPlace(
  state: FormReading,
  id: number,
  read?: ReadDecision,
): boolean {
  for (let at = id; at >= 0 && !state.live[at]; at = state.parent[at])
    if (!isReservedName(state, at, read)) return false;
  return true;
}
