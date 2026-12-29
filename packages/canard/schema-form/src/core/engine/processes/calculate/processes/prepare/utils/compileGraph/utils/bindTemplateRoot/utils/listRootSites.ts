import type { Relation } from '../../../../../../../structures/graph/types/relation';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type {
  RootSite,
  RootWay,
  TemplateRequest,
} from '../../../../../types/templatePlace';
import { isDivided } from './isDivided';
import { groupSites } from './listRootSites/groupSites';
import { relateSites } from './listRootSites/relateSites';
import { listRootWays } from './listRootWays';
import { listStands } from './listStands';
import { repeatSite } from './repeatSite';

/** The root declarations of a template, and how they can stand to each other. */
export interface RootSites {
  /** By group; in a group the fixed ones first. Those that only refer to another one stand behind all, in no group. */
  readonly sites: readonly RootSite[];
  readonly groups: readonly SiteRange[];
  /** The relations between fixed ones of one group that do not simply stand in this order, by left and right index. */
  readonly fixedRelations: readonly (readonly [
    left: number,
    right: number,
    relation: Relation,
  ])[];
}

/** Declarations that lie one behind the other in a list and form a group. */
interface SiteRange {
  readonly start: number;
  /** Where those begin whose order conditions can change. */
  readonly changing: number;
  readonly end: number;
  /** The root declarations of the enclosing template that they extend. */
  readonly roots: readonly number[];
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
  const { rootOrder: above } = unit;
  const { alternativeBearers } = unit.compilation.admission;
  // Only alternatives ask how many declarations an address has.
  const isCounted = request.candidates.some(({ contributions }) =>
    contributions.some(({ schemaPath }) => alternativeBearers.has(schemaPath)),
  );
  const all = [...waysByAddress]
    .map(([address, ways]) => ({ address, ways }))
    .flatMap((site, _, sites) =>
      site.ways.length > 1 && (isCounted || isDivided(site, sites, above))
        ? repeatSite(site)
        : [site],
    )
    .map((site): RootSite => ({ ...site, stands: listStands(site, above) }));
  const isBare = ({ ways }: RootSite) => ways[0].isBare === true;
  const sites: RootSite[] = [];
  const groups: SiteRange[] = [];
  const fixedRelations: [number, number, Relation][] = [];
  for (const group of groupSites(
    all.filter((site) => !isBare(site)),
    above,
  )) {
    const start = sites.length;
    sites.push(...group.fixed);
    const changing = sites.length;
    sites.push(...group.changing);
    groups.push({ start, changing, end: sites.length, roots: group.roots });
    for (const { left, right, relation } of relateSites(group.fixed, above))
      fixedRelations.push([
        sites.indexOf(left, start),
        sites.indexOf(right, start),
        relation,
      ]);
  }
  sites.push(
    ...all
      .filter(isBare)
      .sort((left, right) => (left.address < right.address ? -1 : 1)),
  );
  return { sites, groups, fixedRelations };
}
