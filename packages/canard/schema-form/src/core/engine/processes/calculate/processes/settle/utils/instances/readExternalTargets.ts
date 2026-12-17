import type { State } from '../../../../structures/state/types/state';

/**
 * Resolve the occurrences that may supply a read of one enclosing address.
 * @param state - The mounted state.
 * @param read - An enclosing occurrence the template reads.
 * @returns The read's candidate occurrences, or the original single coordinate.
 */
export function readExternalTargets(state: State, read: number): readonly number[] {
  const local = state.local[read];
  const plan = state.template[read].selections?.get(local);
  if (!plan || plan.occurrence === local) return [read];
  const map = state.instanceMap[read];
  return plan.twins.map((twin) => map[twin]);
}
