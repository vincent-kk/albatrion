import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';
import type {
  OrderQuestion,
  RootSite,
  RootWay,
} from '../../../../../types/templatePlace';

/**
 * Tell whether conditions can let the declaration that comes last by rank come first where both apply: some way of it stands
 * before a way of the other, the two ways can hold together, and no later way of it holds whenever they do. A declaration that
 * only refers to another one says nothing an order could change.
 * @param left - The declaration whose last way comes first.
 * @param right - The other one.
 * @param above - The declarations of the enclosing template whose order its own place decides.
 */
export function dependsOnPlace(
  left: RootSite,
  right: RootSite,
  above: readonly OrderQuestion[] = [],
): boolean {
  if (left.ways[0].isBare || right.ways[0].isBare) return false;
  return left.ways.some((one) =>
    right.ways.some((other) => {
      if (above.some((pair) => isPair(pair, one, other))) return true;
      if (other.position > one.position) return false;
      const both = listNames(one).concat(listNames(other));
      if (both.some((name) => both.includes(negate(name)))) return false;
      return !right.ways.some(
        (later) =>
          later.position > one.position &&
          listNames(later).every((name) => both.includes(name)),
      );
    }),
  );
}

/** Tell whether two ways come from the two declarations of a pair. */
const isPair = (
  { left, right }: OrderQuestion,
  one: RootWay,
  other: RootWay,
): boolean =>
  (left === one.root && right === other.root) ||
  (left === other.root && right === one.root);

/** Name the conditions of a way by address, distance and polarity. */
const listNames = ({ conditions }: RootWay): string[] =>
  conditions.map(
    ({ schemaPath, negated, host }: GateInput) =>
      (negated ? '!' : '@') + host.climbSteps + ' ' + schemaPath,
  );

/** Name the same condition with the other polarity. */
const negate = (name: string): string =>
  (name[0] === '!' ? '@' : '!') + name.slice(1);
