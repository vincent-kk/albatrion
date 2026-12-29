import type { InstanceMap } from '../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../structures/state/types/state';

/**
 * Read the field that uses the template of an instance. The levels of a recursion can share one template, so only the
 * instance tells a row from the region below a property: a region begins with the property, which belongs to the instance
 * around it.
 * @param state - The mounted layout.
 * @param map - The instance.
 * @returns The list of a row, the first occurrence of `map` itself for a region, or -1 for the form.
 */
export function readInstanceHolder(state: State, map: InstanceMap): number {
  const root = map[0];
  return state.instanceMap[root] === map ? state.parent[root] : root;
}
