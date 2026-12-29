import type {
  RootSite,
  TemplateOrder,
} from '../../../../../../types/templatePlace';
import { readCompiledStand } from '../readCompiledStand';
import { areSettled } from './areSettled';
import { divideWays } from './divideWays';
import { listUnsettledRoots } from './listUnsettledRoots';
import type { SiteWay } from './types/siteWay';

/** Root declarations whose order conditions can change, or which stand beside each other. */
export interface SiteGroup {
  /** Those that stand the same to each other wherever the template is used, by rank. */
  readonly fixed: readonly RootSite[];
  /** The others, by address, so that their order tells nothing. */
  readonly changing: readonly RootSite[];
  /** The root declarations of the enclosing template that their ways extend. */
  readonly roots: readonly number[];
}

/**
 * Divide the root declarations of a template into groups that stand in one order at every place. Its cost follows the ways:
 * they are put in order once, and a group ends where all ways before stand before all ways behind.
 * @param sites - The declarations that say something themselves, with the ways at which each can stand.
 * @param above - The order of the root declarations of the enclosing template.
 */
export const groupSites = (
  sites: readonly RootSite[],
  above: TemplateOrder | undefined,
): readonly SiteGroup[] =>
  divideWays(
    sites.flatMap((site) => site.stands.map((way) => ({ site, way }))),
    above,
  ).flatMap((members): readonly SiteGroup[] => {
    const unsettled = listUnsettledRoots(
      members.map(({ way }) => way),
      above,
    );
    const own = [...new Set(members.map(({ site }) => site))];
    // One that is alone is compared with none.
    const isSettled =
      own.length === 1 || (unsettled.size === 0 && areSettled(own, above));
    if (isSettled)
      // The ways that rank them tell the order then, so equal orders come in equal groups.
      return divideWays(
        own.map((site) => ({ site, way: readCompiledStand(site) })),
        above,
      ).map((group) => ({
        fixed: group.map(({ site }) => site),
        changing: [],
        roots: listRoots(group),
      }));
    const isFixed = ({ stands: [{ standing }, second] }: RootSite) =>
      second === undefined &&
      (!unsettled.has(standing.root) || above!.isFixed[standing.root]);
    return [
      {
        fixed: own.filter(isFixed),
        changing: own
          .filter((site) => !isFixed(site))
          .sort((left, right) => (left.address < right.address ? -1 : 1)),
        roots: listRoots(members),
      },
    ];
  });

/** List the root declarations of the enclosing template that some ways extend. */
const listRoots = (ways: readonly SiteWay<RootSite>[]): readonly number[] => [
  ...new Set(ways.map(({ way }) => way.standing.root)),
];
