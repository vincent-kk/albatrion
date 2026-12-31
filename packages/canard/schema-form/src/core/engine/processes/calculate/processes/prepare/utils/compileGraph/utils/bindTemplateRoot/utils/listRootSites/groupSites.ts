import { compareNumberLists } from '../../../../../../../../../../foundations/utils/compute/compareNumberLists';
import type { CompileUnit } from '../../../../../../types/compileUnit';
import type { RootSite } from '../../../../../../types/templatePlace';
import { listUnsettledRoots } from './listUnsettledRoots';
import { findCuts } from './groupSites/findCuts';

/** Root declarations whose order conditions can change, or which stand beside each other. */
export interface SiteGroup {
  /** Those that stand the same to each other wherever the template is used, by rank. */
  readonly fixed: readonly RootSite[];
  /** The others, by address, so that their order tells nothing. */
  readonly changing: readonly RootSite[];
}

/**
 * Divide the declarations a place brings to the root of a template into groups that stand in one order at every place. They are
 * put in order once, and a group ends where all before stand before all behind.
 * @param sites - The declarations.
 * @param unit - The enclosing unit.
 */
export function groupSites(
  sites: readonly RootSite[],
  unit: Pick<CompileUnit, 'order' | 'headCount'>,
): readonly SiteGroup[] {
  const sorted = sites.slice().sort(
    ({ placed: left, standing: one }, { placed: right, standing: other }) =>
      // A template that several places share lists the declarations as the first place does.
      compareNumberLists(left.first.rank, right.first.rank) ||
      one.position - other.position,
  );
  let start = 0;
  return findCuts(sorted, unit).map((end) => {
    const members = sorted.slice(start, end);
    start = end;
    const unsettled = listUnsettledRoots(members, unit);
    const isFixed = ({ standing: { root } }: RootSite): boolean =>
      members.length === 1 ||
      !unsettled.has(root) ||
      (root >= 0 && unit.order.isFixed[root]);
    return {
      fixed: members.filter(isFixed),
      changing: members
        .filter((site) => !isFixed(site))
        .sort((left, right) => (left.address < right.address ? -1 : 1)),
    };
  });
}
