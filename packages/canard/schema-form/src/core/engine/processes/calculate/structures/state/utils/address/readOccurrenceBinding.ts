import type { RecursiveRead } from '../../../graph/types/recursiveRead';
import type { FormReading } from '../../types/formReading';

/**
 * Find what supplies an argument whose climb passes a recursion, from the occurrence that reads it.
 * @param state - The working layout.
 * @param map - The reader's instance map.
 * @param read - The argument.
 * @returns The occurrence that supplies it: the one without a value where the form has too few levels.
 */
export function readOccurrenceBinding(
  state: FormReading,
  map: readonly number[],
  { host, read, targetsByOrigin, absent }: RecursiveRead,
): number {
  let at = map[host];
  for (let left = read.climbSteps; left > 0; left--) {
    at = state.parent[at];
    if (at < 0) return map[absent];
  }
  const targets = targetsByOrigin.get(state.contentTemplate[at])!;
  return state.contentMap[at][targets.get(state.contentLocal[at])!];
}
