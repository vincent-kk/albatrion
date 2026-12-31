import type { RootSite } from '../../../../../../types/templatePlace';
import { type Relation, relateSites } from '../relateSites';

/** Two fixed declarations of which the first one does not come before the second one in both orders. */
export interface RelatedSites {
  /** The one that comes first by its written order. */
  readonly left: RootSite;
  /** The other one. */
  readonly right: RootSite;
  /** How the two stand in the written order and in the order of settings. */
  readonly relation: Relation;
}

/**
 * Relate the fixed root declarations of a group. Each one is compared with those before it, the nearest first, up to one that
 * comes before it and behind all others, so declarations in one order cost one comparison each.
 * @param sites - The declarations, by rank.
 */
export function relateFixed(sites: readonly RootSite[]): readonly RelatedSites[] {
  const related: RelatedSites[] = [];
  const isBehindAll: boolean[] = [];
  sites.forEach((right, index) => {
    isBehindAll[index] = true;
    for (let at = index - 1; at >= 0; at--) {
      const left = sites[at];
      const relation = relateSites(left, right);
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
