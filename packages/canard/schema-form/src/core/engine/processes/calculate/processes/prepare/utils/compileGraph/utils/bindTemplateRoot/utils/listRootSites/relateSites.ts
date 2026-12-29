import type { Relation } from '../../../../../../../../structures/graph/types/relation';
import type {
  RootSite,
  RootWay,
  TemplateOrder,
} from '../../../../../../types/templatePlace';
import { readRankedWay } from '../readRankedWay';
import { relateWays } from '../relateWays';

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
 * @param above - The order of the root declarations of the enclosing template.
 * @param readWay - Reads the way at which one stands.
 */
export function relateSites(
  sites: readonly RootSite[],
  above: TemplateOrder | undefined,
  readWay: (site: RootSite) => RootWay = readRankedWay,
): readonly RelatedSites[] {
  const related: RelatedSites[] = [];
  const isBehindAll: boolean[] = [];
  sites.forEach((right, index) => {
    isBehindAll[index] = true;
    for (let at = index - 1; at >= 0; at--) {
      const left = sites[at];
      const relation = relateWays(readWay(left), readWay(right), above);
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
