import type { GateCoordinate } from '../../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../../types/compileUnit';

/**
 * Tell whether one of some conditions is decided after another one, by the ways to them that are known so far.
 * @param unit - The unit of the conditions.
 * @param conditions - The conditions a new way passes.
 * @param sought - The occurrence of the condition the way leads to.
 */
export function waitsFor(
  { gateWays }: CompileUnit,
  conditions: readonly GateCoordinate[],
  sought: number,
): boolean {
  const seen = new Set<number>();
  const search = ({ occurrence }: GateCoordinate): boolean => {
    if (occurrence === sought) return true;
    if (seen.has(occurrence)) return false;
    seen.add(occurrence);
    return [...(gateWays?.get(occurrence)?.lists.values() ?? [])].some((list) =>
      list.some(search),
    );
  };
  return conditions.some(search);
}
