import type { Relation } from '../../../../../../../../structures/graph/types/relation';
import type { RootSite } from '../../../../../../types/templatePlace';
import type { SiteComparer } from '../createSiteComparer';

/** Two declarations of which the first does not come before the second one at every place. */
export interface RelatedSites {
  readonly left: RootSite;
  readonly right: RootSite;
  /** How the first one can stand to the second one. */
  readonly relations: readonly Relation[];
}

/**
 * Find the root declarations whose order something has to tell. Each one is compared with those before it, the nearest first,
 * up to one that comes before it and behind all others, so declarations in one fixed order cost one comparison each.
 * @param sites - The declarations, by the ways that rank them.
 * @param comparer - Compares two of them.
 */
export function relateSites(
  sites: readonly RootSite[],
  { isBefore, listRelations }: SiteComparer,
): readonly RelatedSites[] {
  const related: RelatedSites[] = [];
  const isBehindAll: boolean[] = [];
  sites.forEach((right, index) => {
    isBehindAll[index] = true;
    for (let at = index - 1; at >= 0; at--) {
      const left = sites[at];
      if (isBefore(left, right)) {
        if (isBehindAll[at]) break;
        continue;
      }
      isBehindAll[index] = false;
      const relations = listRelations(left, right);
      if (relations.length) related.push({ left, right, relations });
    }
  });
  return related;
}
