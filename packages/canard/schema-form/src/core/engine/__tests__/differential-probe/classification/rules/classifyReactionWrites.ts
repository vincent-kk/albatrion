import { transientAlternatives } from '../../../step-reference/fixtures/transientAlternatives';
import type { Difference, ProbeForm } from '../../types';
import type { DifferenceClass } from '../classes';

/**
 * Attribute differences in committed sources to a departure or a transient instance.
 * @param form - Shared workload under observation.
 * @param difference - Observed discrepancy at the public boundary.
 * @returns A class only for the affected retained sources in these workloads.
 */
export function classifyReactionWrites(
  form: ProbeForm,
  difference: Difference,
): DifferenceClass | undefined {
  const { channel, operation, path } = difference;
  if (operation === 3) {
    const alternative = transientAlternatives.find(
      ({ name }) => name === form.name,
    );
    if (
      alternative &&
      (channel === 'output' ||
        channel === 'value' ||
        channel === 'onChange value') &&
      (path === alternative.container || path === alternative.container + '/0')
    )
      return 'middle-only-source-restoration';
  }
  if (operation !== 1 || channel !== 'inactive source') return undefined;
  if (
    form.name === 'final-departure-resolver-replaces-revival-write' &&
    path === '/o/y'
  )
    return 'departure-resolver-wins';
  return undefined;
}
