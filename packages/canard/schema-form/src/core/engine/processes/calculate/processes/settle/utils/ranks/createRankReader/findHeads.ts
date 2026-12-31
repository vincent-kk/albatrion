import type { PlacedHeads } from '../../../../../structures/graph/types/graphAdmission';
import type { InstanceMap } from '../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../structures/state/types/state';
import { readInstanceHolder } from '../../instances/readInstanceHolder';

/** The declarations at the root of a template where an instance uses it. */
interface HeadsAtPlace extends PlacedHeads {
  /** The instance that holds the place, in which the standings are told. */
  readonly enclosingInstance: InstanceMap;
}

/**
 * Find where the declarations at the root of a template stand, from the instance that holds the place.
 * @param state - The mounted layout.
 * @param instance - An instance of the template, not the one of the form.
 */
export function findHeads(state: State, instance: InstanceMap): HeadsAtPlace {
  const [first] = instance;
  const holder = readInstanceHolder(state, instance);
  const graph = state.template[holder];
  const local = state.local[holder];
  const position =
    holder === first
      ? 0
      : Math.min(
          state.pos[state.slot[first]],
          graph.prefix[local]?.length ?? 0,
        );
  return {
    ...graph.placedHeads!.get(local)![position],
    enclosingInstance: state.instanceMap[holder],
  };
}
