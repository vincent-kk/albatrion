import type { CompileUnit } from '../../../../../types/compileUnit';
import type {
  RootSite,
  RootWay,
  TemplateRequest,
} from '../../../../../types/templatePlace';
import { dependsOnPlace } from './dependsOnPlace';
import { isDivided } from './isDivided';
import { listRootWays } from './listRootWays';
import { readRankedWay } from './readRankedWay';
import { repeatSite } from './repeatSite';

/** The root declarations of a template, and which two have no fixed order. */
export interface RootSites {
  /** In the order of the ways that rank them. Those without a fixed order stand by address, so that their order tells nothing. */
  readonly sites: readonly RootSite[];
  /** Tell whether the place decides which of two declarations comes last. */
  readonly isTied: (left: RootSite, right: RootSite) => boolean;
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
        readRankedWay(left).position - readRankedWay(right).position,
    );
  const tied = new Map(
    rest.map((site, index) => [
      site,
      new Set(
        rest
          .slice(index + 1)
          .filter((other) => dependsOnPlace(site, other, above)),
      ),
    ]),
  );
  const isTied = (left: RootSite, right: RootSite) =>
    tied.get(left)!.has(right) || tied.get(right)!.has(left);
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
  return { sites, isTied };
}
