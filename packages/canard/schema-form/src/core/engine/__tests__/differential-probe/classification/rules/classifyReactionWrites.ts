import type { Difference, ProbeForm } from '../../types';
import type { DifferenceClass } from '../classes';

/** Hidden paths directly targeted by the focused reaction workloads. */
const neverLiveTargets = new Map([
  ['hidden-reaction-write-reverted', ['/o/q']],
  ['inactive-throughout-drops-rule-writes', ['/object/nested/q']],
  ['inactive-target-inject-discarded', ['/box/m', '/box/n']],
]);

/**
 * Attribute a retained-source difference to a witnessed reaction or final departure.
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
  if (neverLiveTargets.get(form.name)?.includes(path))
    return 'never-live-reaction-write';
  if (
    form.name === 'final-departure-resolver-replaces-revival-write' &&
    path === '/o/y'
  )
    return 'departure-resolver-wins';
  return undefined;
}
