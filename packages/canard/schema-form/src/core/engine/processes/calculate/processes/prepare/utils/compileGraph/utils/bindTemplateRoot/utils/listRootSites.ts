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
import { readRankedWay } from './readRankedWay';
import { repeatSite } from './repeatSite';

/** The root declarations of a template, and how they can stand to each other. */
export interface RootSites {
  /** In the order of the ways that rank them. Those without a fixed order stand by address, so that their order tells nothing. */
  readonly sites: readonly RootSite[];
  /** List how the first of two declarations can stand to the second one; empty where nothing asks. */
  readonly readRelations: (
    left: RootSite,
    right: RootSite,
  ) => readonly Relation[];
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
  const compareSites = createSiteComparer(above);
  const relations = new Map(
    rest.map((site, index) => [
      site,
      new Map(
        rest
          .slice(index + 1)
          .map((other) => [other, compareSites(site, other)]),
      ),
    ]),
  );
  const readRelations = (left: RootSite, right: RootSite) =>
    relations.get(left)!.get(right) ??
    relations.get(right)!.get(left)!.map(reverseRelation);
  const isTied = (left: RootSite, right: RootSite) => {
    const [relation, ...others] = readRelations(left, right);
    if (!relation) return false;
    return others.length > 0 || !relation.authoredOrder || !relation.settingOrder;
  };
  const sites: RootSite[] = [];
  while (rest.length) {
    const open = rest.filter((site, index) =>
      rest.slice(0, index).every((other) => isTied(site, other)),
    );
    const next = open.reduce((one, other) =>
      other.address < one.address ? other : one,
    );
    sites.push(next);
    rest.splice(rest.indexOf(next), 1);
  }
  return { sites, readRelations };
}
