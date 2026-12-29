import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import type {
  OrderQuestion,
  RootSite,
  RootWay,
} from '../../../../../types/templatePlace';
import { isUndecided } from './isUndecided';

/**
 * Tell whether another declaration can stand between two ways of one, and both say something about a type, there or in a
 * field below. The first declaration that applies decides a type (`solveKinds`), so the first way then counts beside the
 * last one.
 * @param site - The declaration.
 * @param sites - All of them.
 * @param above - The declarations of the enclosing template whose order its own place decides.
 */
export function isDivided(
  { ways }: RootSite,
  sites: readonly RootSite[],
  above: readonly OrderQuestion[],
): boolean {
  const own = ways[0].contributions;
  if (!own.some(restrictsType)) return false;
  const [first, last] = [ways[0].position, ways.at(-1)!.position];
  const isBetween = (way: RootWay) =>
    (first < way.position && way.position < last) ||
    ways.some((one) => isUndecided(above, one, way));
  const known = own.map(({ schemaPath }) => schemaPath);
  return sites.some(
    (other) =>
      other.ways[0].contributions.some(
        (contribution) =>
          restrictsType(contribution) &&
          !known.includes(contribution.schemaPath),
      ) && other.ways.some(isBetween),
  );
}

/** Tell whether a declaration states a type or a structure, or takes no value at all. */
const restrictsType = ({ kinds, alternatives, forbidding }: ContributionInput): boolean =>
  kinds !== undefined || alternatives !== undefined || forbidding === true;
