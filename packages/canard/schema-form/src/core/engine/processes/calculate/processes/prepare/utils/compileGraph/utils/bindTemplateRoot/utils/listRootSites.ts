import type { CompileUnit } from '../../../../../types/compileUnit';
import type {
  RootSite,
  RootWay,
  TemplateRequest,
} from '../../../../../types/templatePlace';
import { dependsOnPlace } from './dependsOnPlace';
import { listRootWays } from './listRootWays';

/** The root declarations of a template, and which two have no fixed order. */
export interface RootSites {
  /** In the order of their last ways. Those without a fixed order stand by address, so that their order tells nothing. */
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
  const rest = [...waysByAddress]
    .map(([address, ways]): RootSite => ({ address, ways }))
    .sort((left, right) => readPosition(left) - readPosition(right));
  const tied = new Map(
    rest.map((site, index) => [
      site,
      new Set(
        rest
          .slice(index + 1)
          .filter((other) => dependsOnPlace(site, other, unit.orderQuestions)),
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

/** Read the position of the way that comes last. */
const readPosition = ({ ways }: RootSite): number => ways.at(-1)!.position;
