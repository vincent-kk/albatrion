import type { InstanceMap } from '../../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../../structures/state/types/state';
import { readInstanceHolder } from '../../../../../utils/instances/readInstanceHolder';

/**
 * Find the innermost instance around a field whose ranks depend on its place.
 * @param state - The mounted layout.
 * @param owner - The field; -1 for the outside of the form.
 * @returns The instance map, or undefined where the compiled rank is complete.
 */
export function findPlacedInstance(
  state: State,
  owner: number,
): InstanceMap | undefined {
  for (
    let at = owner;
    at >= 0;
    at = readInstanceHolder(state, state.instanceMap[at])
  )
    if (state.template[at].isRankedByPlace) return state.instanceMap[at];
  return undefined;
}
