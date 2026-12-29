import type { CompileUnit, WayStep } from '../../../../../types/compileUnit';

/**
 * Tell whether one of some conditions is decided after another one, by the ways to them that are known so far.
 * @param unit - The unit of the conditions.
 * @param steps - The conditions a new way passes.
 * @param sought - The occurrence of the condition the way leads to.
 */
export function waitsFor(
  { gateWays }: CompileUnit,
  steps: readonly WayStep[],
  sought: number,
): boolean {
  const seen = new Set<number>();
  const search = ({ needed: { occurrence } }: WayStep): boolean => {
    if (occurrence === sought) return true;
    if (seen.has(occurrence)) return false;
    seen.add(occurrence);
    return gateWays!.get(occurrence)?.lists.some((list) => list.some(search)) === true;
  };
  return steps.some(search);
}
