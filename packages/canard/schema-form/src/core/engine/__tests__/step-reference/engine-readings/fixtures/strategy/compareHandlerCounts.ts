import type { Result } from '../../../types';
import { compareStrategyObservations } from './compareStrategyObservations';

/**
 * Compare the number of times the independently attached rules fired at each address.
 * @param form - Stable identifier of the authored history.
 * @param operation - Shared phase and operation label.
 * @param actual - Engine invocation counts, including discarded work.
 * @param expected - Reference result with its authored invocation log.
 * @returns Invocation-count differences by address.
 */
export function compareHandlerCounts(
  form: string,
  operation: string,
  actual: Readonly<Record<string, number>>,
  expected: Result,
) {
  const counts = new Map<string, number>();
  for (const { path } of expected.calls)
    counts.set(path, (counts.get(path) ?? 0) + 1);
  const paths = new Set([...Object.keys(actual), ...counts.keys()]);
  return compareStrategyObservations(
    form,
    operation,
    new Map(
      [...paths].map((path) => [path, { handlerCalls: actual[path] ?? 0 }]),
    ),
    new Map(
      [...paths].map((path) => [path, { handlerCalls: counts.get(path) ?? 0 }]),
    ),
  );
}
