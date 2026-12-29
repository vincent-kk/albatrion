import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import type {
  RootSite,
  RootWay,
  TemplateOrder,
} from '../../../../../types/templatePlace';
import { listUnsettledRoots } from './listRootSites/listUnsettledRoots';

/**
 * Tell whether another declaration can stand between two ways of one, and both say something about a type, there or in a
 * field below. The first declaration that applies decides a type (`solveKinds`), so the first way then counts beside the
 * last one.
 * @param site - The declaration.
 * @param sites - All of them.
 * @param above - How the root declarations of the enclosing template stand to each other.
 */
export function isDivided(
  { ways }: Pick<RootSite, 'ways'>,
  sites: readonly Pick<RootSite, 'ways'>[],
  above: TemplateOrder | undefined,
): boolean {
  const own = ways[0].contributions;
  if (!own.some(restrictsType)) return false;
  const [first, last] = [ways[0], ways.at(-1)!].map(
    ({ standing }) => standing.position,
  );
  const isBetween = (way: RootWay) => {
    const { position } = way.standing;
    return (
      (first < position && position < last) ||
      listUnsettledRoots([way, ...ways], above).has(way.standing.root)
    );
  };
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
const restrictsType = ({
  kinds,
  alternatives,
  forbidding,
}: ContributionInput): boolean =>
  kinds !== undefined || alternatives !== undefined || forbidding === true;
