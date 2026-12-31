import type { Standing } from '../../../../../../../../foundations/utils/ranks/standing';
import type { PlacedStanding } from '../../../../../../structures/graph/types/relation';
import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * Add a declaration to those of a unit that others extend.
 * @param unit - The unit; gains the declaration in `standings` and `order`.
 * @param at - Where it stands by the blueprint, expressed at the root.
 * @param compiled - Where it stands with every condition fulfilled.
 * @param isFixed - Whether no condition changes that.
 * @returns Its index.
 */
export function addRoot(
  { standings, order }: Pick<CompileUnit, 'standings' | 'order'>,
  at: Standing,
  compiled: PlacedStanding,
  isFixed: boolean,
): number {
  order.groups.push(-1);
  order.compiledStandings.push(compiled);
  order.isFixed.push(isFixed);
  order.isCounted.push(false);
  return standings.push(at) - 1;
}
