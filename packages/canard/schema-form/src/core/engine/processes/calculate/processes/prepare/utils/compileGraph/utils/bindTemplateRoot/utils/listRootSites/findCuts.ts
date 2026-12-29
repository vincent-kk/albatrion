import type {
  RootWay,
  TemplateOrder,
} from '../../../../../../types/templatePlace';
import { relateWays } from '../relateWays';
import { listUnsettledRoots } from './listUnsettledRoots';
import type { SiteWay } from './types/siteWay';

/**
 * Find where all ways before stand before all ways behind, in both orders and at every place.
 * @param ways - The ways by position, each with its declaration.
 * @param above - The order of the root declarations of the enclosing template.
 * @returns The position behind each group; the number of ways is the last one.
 */
export function findCuts<Owner extends object>(
  ways: readonly SiteWay<Owner>[],
  above: TemplateOrder | undefined,
): readonly number[] {
  const unsettled = listUnsettledRoots(
    ways.map(({ way }) => way),
    above,
  );
  // The ways of one declaration stay together, and so do those whose order the enclosing template leaves open.
  const nameTies = ({
    site,
    way: { standing },
  }: SiteWay<Owner>): (Owner | number)[] =>
    unsettled.has(standing.root)
      ? [site, above!.groups[standing.root]]
      : [site];
  const last = new Map<Owner | number, number>();
  ways.forEach((each, at) => {
    for (const tie of nameTies(each)) last.set(tie, at);
  });
  const isLater = (one: RootWay, other: RootWay) =>
    relateWays(one, other, above).settingOrder > 0;
  // Settings leave the place of a property out, so a way that is written behind another one can stand before it.
  const least: RootWay[] = [];
  for (let at = ways.length - 1; at >= 0; at--) {
    const { way } = ways[at];
    least[at] =
      least[at + 1] && isLater(way, least[at + 1]) ? least[at + 1] : way;
  }
  const cuts: number[] = [];
  let reach = 0;
  let greatest = ways[0]?.way;
  ways.forEach((each, at) => {
    const { way } = each;
    reach = Math.max(reach, ...nameTies(each).map((tie) => last.get(tie)!));
    if (isLater(way, greatest)) greatest = way;
    const next = ways[at + 1];
    if (
      !next ||
      (reach === at &&
        relateWays(way, next.way, above).authoredOrder < 0 &&
        relateWays(greatest, least[at + 1], above).settingOrder < 0)
    )
      cuts.push(at + 1);
  });
  return cuts;
}
