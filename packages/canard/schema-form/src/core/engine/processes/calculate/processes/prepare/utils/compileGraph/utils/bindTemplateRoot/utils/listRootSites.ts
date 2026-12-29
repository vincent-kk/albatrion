import type { Relation } from '../../../../../../../structures/graph/types/relation';
import { reverseRelation } from '../../../../../../../structures/graph/utils/relations/reverseRelation';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type {
  RootSite,
  RootWay,
  TemplateRequest,
} from '../../../../../types/templatePlace';
import { isDivided } from './isDivided';
import { listRootWays } from './listRootWays';
import { createSiteComparer } from './createSiteComparer';
import { arrangeSites } from './listRootSites/arrangeSites';
import { relateSites } from './listRootSites/relateSites';
import { readRankedWay } from './readRankedWay';
import { repeatSite } from './repeatSite';

/** The root declarations of a template, and how they can stand to each other. */
export interface RootSites {
  /** In the order of the ways that rank them. Those without a fixed order stand by address, so that their order tells nothing. */
  readonly sites: readonly RootSite[];
  /** The pairs that do not simply stand in this order, by left and right index. */
  readonly pairs: readonly SitePair[];
}

/** Two root declarations, and how the one with the lower index can stand to the other one. */
export interface SitePair {
  readonly left: number;
  readonly right: number;
  readonly relations: readonly Relation[];
}

/**
 * Group the ways to the root of a template by the declaration they lead to, and order the declarations.
 * @param unit - The unit that uses the template.
 * @param request - What it uses the template for.
 */
export function listRootSites(
  unit: CompileUnit,
  request: TemplateRequest,
): RootSites {
  const waysByAddress = new Map<string, RootWay[]>();
  for (const [address, way] of listRootWays(unit, request)) {
    const ways = waysByAddress.get(address);
    if (ways) ways.push(way);
    else waysByAddress.set(address, [way]);
  }
  const above = unit.orderQuestions ?? [];
  const { alternativeBearers } = unit.compilation.admission;
  // Only alternatives ask how many declarations an address has.
  const isCounted = request.candidates.some(({ contributions }) =>
    contributions.some(({ schemaPath }) => alternativeBearers.has(schemaPath)),
  );
  const rest = [...waysByAddress]
    .map(([address, ways]): RootSite => ({ address, ways }))
    .flatMap((site, _, sites) =>
      site.ways.length > 1 && (isCounted || isDivided(site, sites, above))
        ? repeatSite(site)
        : [site],
    )
    .sort(
      (left, right) =>
        readRankedWay(left).standing.position -
        readRankedWay(right).standing.position,
    );
  const related = relateSites(rest, createSiteComparer(above));
  const sites = arrangeSites(rest, related);
  const indices = new Map(sites.map((site, index) => [site, index]));
  const pairs = related.map(({ left, right, relations }): SitePair => {
    const [one, other] = [indices.get(left)!, indices.get(right)!];
    return one < other
      ? { left: one, right: other, relations }
      : { left: other, right: one, relations: relations.map(reverseRelation) };
  });
  pairs.sort(
    (one, other) => one.left - other.left || one.right - other.right,
  );
  return { sites, pairs };
}
