import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';
import type {
  OrderQuestion,
  RootSite,
  RootWay,
} from '../../../../../types/templatePlace';
import { isUndecided } from './isUndecided';

/**
 * Tell whether conditions can let the declaration that comes last by rank come first where both apply: some way of it stands
 * before a way of the other, the two ways can hold together, and no way holds whenever they do that puts it back: a later one
 * of it, or an earlier one of the other where that stands at its first way. A declaration that only refers to another one says
 * nothing an order could change.
 * @param left - The declaration that comes first by rank.
 * @param right - The other one.
 * @param above - The declarations of the enclosing template whose order its own place decides.
 */
export function dependsOnPlace(
  left: RootSite,
  right: RootSite,
  above: readonly OrderQuestion[] = [],
): boolean {
  if (left.ways[0].isBare || right.ways[0].isBare) return false;
  const isAnyUndecided = left.ways.some((one) =>
    right.ways.some((other) => isUndecided(above, one, other)),
  );
  if (isAnyUndecided) return true;
  return listStands(left).some((one) =>
    listStands(right).some((other) => {
      if (other.position >= one.position) return false;
      const both = listNames(one).concat(listNames(other));
      if (both.some((name) => both.includes(negate(name)))) return false;
      const holds = (way: RootWay) =>
        listNames(way).every((name) => both.includes(name));
      const keepsLast =
        !right.standsFirst &&
        right.ways.some((way) => way.position > one.position && holds(way));
      const keepsFirst =
        left.standsFirst &&
        left.ways.some((way) => way.position <= other.position && holds(way));
      return !keepsLast && !keepsFirst;
    }),
  );
}

/** List the ways at which a declaration can stand. The last one is never the first of two. */
const listStands = ({ ways, standsFirst }: RootSite): readonly RootWay[] =>
  standsFirst ? ways.slice(0, -1) : ways;

/** Name the conditions of a way by address, distance and polarity. */
const listNames = ({ conditions }: RootWay): string[] =>
  conditions.map(
    ({ schemaPath, negated, host }: GateInput) =>
      (negated ? '!' : '@') + host.climbSteps + ' ' + schemaPath,
  );

/** Name the same condition with the other polarity. */
const negate = (name: string): string =>
  (name[0] === '!' ? '@' : '!') + name.slice(1);
