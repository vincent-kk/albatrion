import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { GraphInput } from '../../../../../../structures/contract/types/graphInput';
import type { TemplateUse } from '../../../../../../structures/graph/types/templateUse';
import { readStanding } from '../../../../../../structures/contract/utils/declarations/readStanding';
import { type RankScope, climbStanding } from '../../../../../../structures/graph/utils/ranks/climbStanding';
import { storeAtPlace } from '../../../../../../structures/graph/utils/places/storeAtPlace';
import { findPlacedRoot } from './findPlacedRoot';
import type { PlacedUse } from './listTemplateUses';

/** What the ranks of a compiled form are followed with. */
export interface CompiledRankScope extends RankScope<TemplateUse> {
  /** The places of every template. */
  readonly uses: ReadonlyMap<Graph, readonly PlacedUse[]>;
  /** Reads a rank in the coordinates of its template. */
  readonly readRank: GraphInput['readRank'];
}

/**
 * Say for every place of a template whose ranks depend on it what the ranks at the root of the template become there. The
 * recursive levels of a form share one template, and the rank of a handler grows with the level; a declaration that
 * several conditions bring has the rank of a way that applies.
 * @param scope - The compiled form; its graphs gain the ranks.
 */
export function bindPlacedRanks(scope: CompiledRankScope): void {
  for (const [template, uses] of scope.uses) {
    if (!template.isRankedByPlace) continue;
    for (const use of uses) bindRanksAt(scope, use);
  }
}

/** Bind what the ranks become at one place. */
function bindRanksAt(scope: CompiledRankScope, use: PlacedUse): void {
  const { graph, local, position, place } = use;
  const { candidates, chosenWays, sites, template } = place;
  const { conditions, order } = chosenWays!;
  const ways = sites.map((site, index) =>
    site.ways.map((way, at) => ({
      standing: way.standing,
      ...(site.standsFirst && { standsFirst: true as const }),
      conditions: conditions[index][at] ?? [],
      placedRoot: findPlacedRoot(scope.uses, graph, way.standing.root),
      rank: climbStanding(
        scope,
        { graph, local, position },
        candidates[way.candidate],
        readStanding(scope, way.contributions[0]),
      ).rank,
    })),
  );
  storeAtPlace((graph.placedRanks ??= new Map()), local, position, {
    template: template.rootStandings!.map(({ rank }) => rank),
    ways,
    order,
  });
}
