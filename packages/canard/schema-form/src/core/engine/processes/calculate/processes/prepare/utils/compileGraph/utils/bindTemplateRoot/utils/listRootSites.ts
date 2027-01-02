import { nameContribution } from '../../../../../../../structures/contract/utils/declarations/nameContribution';
import { readStanding } from '../../../../../../../structures/contract/utils/declarations/readStanding';
import { placeStanding } from '../../../../../../../structures/state/utils/selections/placeStanding';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type {
  RootSite,
  TemplateRequest,
} from '../../../../../types/templatePlace';
import { findStanding } from '../../findStanding';
import { groupSites } from './listRootSites/groupSites';
import { relateFixed } from './listRootSites/relateFixed';
import type { Relation } from './relateSites';

/** The declarations a place brings to the root of a template, and how they can stand to each other. */
export interface RootSites {
  /** By group; in a group the fixed ones first. */
  readonly sites: readonly RootSite[];
  /** Where each group lies in `sites`. */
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
  /** The first one of the group. */
  readonly start: number;
  /** Where those begin whose order conditions can change. */
  readonly firstChangingIndex: number;
  /** The one behind the last of the group. */
  readonly end: number;
}

/**
 * List the declarations a place brings to the root of a template, and order them.
 * @param unit - The unit that uses the template.
 * @param request - What it uses the template for.
 * @param isRegion - Whether the template begins below a recursive property. The property stays with its place, and the template
 *   finds every declaration of it there, also those that others lead to.
 */
export function listRootSites(
  unit: CompileUnit,
  { id, position, candidates }: TemplateRequest,
  isRegion: boolean,
): RootSites {
  const { order, headCount } = unit;
  const compiled = { ...order, read: new Map<number, number>() };
  const parent = position === undefined ? unit.graph.parent[id] : id;
  let count = 0;
  const { alternativeBearers } = unit.compilation.admission;
  const all = candidates.flatMap((edge, candidate) => {
    // Only an alternative asks how many shapes there are, here or in a field below.
    const hasAlternative = edge.contributions.some(({ schemaPath }) =>
      alternativeBearers.has(schemaPath),
    );
    return edge.contributions.flatMap((contribution) => {
      const { ways } = contribution;
      const own =
        isRegion || ways.length === 0
          ? [undefined]
          : ways.flatMap(({ standing }) => (standing ? [standing] : []));
      return own.map((way, at): RootSite => {
        const standing = {
          // Only the fields below a recursive property ask its place where the declarations stand.
          ...findStanding(
            unit,
            { parent, edge, position, ...(isRegion && { container: 'object' }) },
            contribution,
            way,
          ),
          position: count++,
        };
        const { root } = standing;
        return {
          address: JSON.stringify([candidate, nameContribution(contribution), at]),
          own: way ?? readStanding(unit.compilation, contribution),
          standing,
          compiledStanding: {
            first: placeStanding(standing, compiled, isUnread, 'first'),
            last: placeStanding(standing, compiled, isUnread, 'last'),
            isSeveral: order.compiledStandings[root]?.isSeveral === true,
          },
          isCounted:
            hasAlternative &&
            root >= 0 &&
            (root >= headCount ? !order.isFixed[root] : order.isCounted[root]),
        };
      });
    });
  });
  const sites: RootSite[] = [];
  const groups: SiteRange[] = [];
  const fixedRelations: [number, number, Relation][] = [];
  for (const { fixedSites, changingSites: moved } of groupSites(all, unit)) {
    const start = sites.length;
    sites.push(...fixedSites);
    const changing = sites.length;
    sites.push(...moved);
    groups.push({ start, firstChangingIndex: changing, end: sites.length });
    for (const { left, right, relation } of relateFixed(fixedSites))
      fixedRelations.push([
        sites.indexOf(left, start),
        sites.indexOf(right, start),
        relation,
      ]);
  }
  return { sites, groups, fixedRelations };
}

/** Reads nothing: the order where the unit was compiled. */
const isUnread = (): undefined => undefined;
