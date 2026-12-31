import type { CompileUnit } from '../../../../../../../types/compileUnit';
import type { RootSite } from '../../../../../../../types/templatePlace';
import { relateSites } from '../../relateSites';
import { listUnsettledRoots } from '../listUnsettledRoots';

/**
 * Find where a list of declarations can be cut so that all before a cut stand before all behind it, in both orders and at every
 * place.
 */
export function findCuts(
  sites: readonly RootSite[],
  unit: Pick<CompileUnit, 'order' | 'headCount'>,
): readonly number[] {
  const { groups } = unit.order;
  const unsettled = listUnsettledRoots(sites, unit);
  const isFree = [...unsettled].some((root) => root >= unit.headCount);
  /** Those whose order the enclosing unit leaves open stay together. */
  const nameTie = ({ standing: { root } }: RootSite): number | undefined =>
    unsettled.has(root) ? (isFree ? -1 : groups[root]) : undefined;
  const last = new Map<number, number>();
  sites.forEach((site, at) => {
    const tie = nameTie(site);
    if (tie !== undefined) last.set(tie, at);
  });
  const isLater = (one: RootSite, other: RootSite) =>
    relateSites(one, other).settingOrder > 0;
  // Settings leave the place of a property out, so one that is written behind another one can stand before it.
  const least: RootSite[] = [];
  for (let at = sites.length - 1; at >= 0; at--)
    least[at] =
      least[at + 1] && isLater(sites[at], least[at + 1])
        ? least[at + 1]
        : sites[at];
  const cuts: number[] = [];
  let reach = 0;
  let greatest = sites[0];
  sites.forEach((site, at) => {
    const tie = nameTie(site);
    if (tie !== undefined) reach = Math.max(reach, last.get(tie)!);
    if (isLater(site, greatest)) greatest = site;
    const next = sites[at + 1];
    if (
      !next ||
      (reach <= at &&
        relateSites(site, next).authoredOrder < 0 &&
        relateSites(greatest, least[at + 1]).settingOrder < 0)
    )
      cuts.push(at + 1);
  });
  return cuts;
}
