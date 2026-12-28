import type { InstanceMap } from '../../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../../structures/state/types/state';

/**
 * Find the innermost instance around a field whose template stands at several places.
 * @param state - The mounted layout.
 * @param owner - The field; -1 for the outside of the form.
 * @returns The instance map, or undefined when every template around the field has one place.
 */
export function findPlacedInstance(
  state: State,
  owner: number,
): InstanceMap | undefined {
  for (let at = owner; at >= 0; at = readHolder(state, state.instanceMap[at]))
    if (state.template[at].hasSeveralPlaces) return state.instanceMap[at];
  return undefined;
}

/**
 * Read the field that uses the template of an instance: the list of a row, or the property a region lies below, which is an
 * occurrence of the instance around it.
 * @param state - The mounted layout.
 * @param map - The instance.
 * @returns The occurrence, or -1 for the form itself.
 */
export function readHolder(state: State, map: InstanceMap): number {
  const root = map[0];
  return state.instanceMap[root] === map ? state.parent[root] : root;
}
