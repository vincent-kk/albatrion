import type { Difference, ProbeForm } from '../../types';
import type { DifferenceClass } from '../classes';

/**
 * Attribute a retained-source difference to the final departure resolver.
 * @param form - Shared workload whose first write triggers the witness.
 * @param difference - Observed discrepancy at the public boundary.
 * @returns A class only for the affected retained sources in these workloads.
 */
export function classifyReactionWrites(
  form: ProbeForm,
  difference: Difference,
): DifferenceClass | undefined {
  const { channel, operation, path } = difference;
  if (operation !== 1 || channel !== 'inactive source') return undefined;
  if (
    form.name === 'final-departure-resolver-replaces-revival-write' &&
    path === '/o/y'
  )
    return 'departure-resolver-wins';
  return undefined;
}
