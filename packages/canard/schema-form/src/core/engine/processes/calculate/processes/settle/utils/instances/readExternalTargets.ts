import type { InstanceMap } from '../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../structures/state/types/state';

/**
 * Resolve the occurrences that may supply a read of one enclosing address.
 * @param state - The mounted state.
 * @param instance - Coordinates of the reading template.
 * @param index - External index that names the suppliers.
 * @returns The read's candidate occurrences, or the original single coordinate.
 */
export function readExternalTargets(state: State, instance: InstanceMap, index: number): readonly number[] {
  const suppliers = instance.gateSuppliers?.get(index);
  if (suppliers) return suppliers;
  const read = instance[index];
  const local = state.local[read];
  const plan = state.template[read].selections?.get(local);
  if (!plan || plan.occurrence === local) return [read];
  const map = state.instanceMap[read];
  return plan.twins.map((twin) => map[twin]);
}
