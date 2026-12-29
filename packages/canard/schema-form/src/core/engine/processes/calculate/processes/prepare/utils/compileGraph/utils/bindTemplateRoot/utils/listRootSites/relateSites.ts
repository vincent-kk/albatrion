import type { RootSite, RootWay } from '../../../../../../types/templatePlace';
import { readCompiledStand } from '../readCompiledStand';
import { type Relation, relateWays } from '../relateWays';

/** Two fixed declarations of which the first one does not come before the second one in both orders. */
export interface RelatedSites {
  readonly left: RootSite;
  readonly right: RootSite;
  readonly relation: Relation;
}

/**
 * Relate root declarations of a group at one way each. Each one is compared with those before it, the nearest first, up to one that
 * comes before it and behind all others, so declarations in one order cost one comparison each.
 * @param sites - The declarations, by rank.
 * @param readWay - Reads the way at which one stands.
 */
export function relateSites(
  sites: readonly RootSite[],
  readWay: (site: RootSite) => RootWay = readCompiledStand,
): readonly RelatedSites[] {
  const related: RelatedSites[] = [];
  const isBehindAll: boolean[] = [];
  sites.forEach((right, index) => {
    isBehindAll[index] = true;
    for (let at = index - 1; at >= 0; at--) {
      const left = sites[at];
      const relation = relateWays(readWay(left), readWay(right));
      if (relation.authoredOrder < 0 && relation.settingOrder < 0) {
        if (isBehindAll[at]) break;
        continue;
      }
      isBehindAll[index] = false;
      related.push({ left, right, relation });
    }
  });
  return related;
}
