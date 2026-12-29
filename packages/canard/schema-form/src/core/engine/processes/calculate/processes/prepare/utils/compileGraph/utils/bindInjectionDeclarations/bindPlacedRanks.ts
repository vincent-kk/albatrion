import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { PlacedUse } from './listTemplateUses';
import { type RankScope, climbRank } from './climbRank';

/**
 * Say for every place of a template whose ranks depend on it what the ranks at the root of the template become there. The
 * recursive levels of a form share one template, and the rank of a handler grows with the level; a declaration that
 * several conditions bring has the rank of a way that applies.
 * @param root - The root graph; marked when there is such a template.
 * @param scope - The compiled form; its graphs gain the ranks.
 */
export function bindPlacedRanks(root: Graph, scope: RankScope): void {
  for (const [template, uses] of scope.uses) {
    if (!template.isRankedByPlace) continue;
    root.hasPlacedRanks = true;
    for (const use of uses) bindRanksAt(scope, use);
  }
}

/** Bind what the ranks become at one place. */
function bindRanksAt(scope: RankScope, use: PlacedUse): void {
  const { graph, local, position, place } = use;
  const { candidates, chosenWays, sites, template } = place;
  const { conditions, pairs } = chosenWays!;
  const { readRank } = scope.input;
  const ways = sites.map((site, index) =>
    site.ways.map((way, at) => ({
      root: way.root,
      position: way.position,
      ...(site.standsFirst && { standsFirst: true as const }),
      conditions: conditions[index][at] ?? [],
      rank: climbRank(
        scope,
        { graph, local, position },
        candidates[way.candidate],
        readRank(way.contributions[0]),
      ),
    })),
  );
  const byPosition = (graph.placedRanks ??= new Map()).get(local) ?? [];
  graph.placedRanks.set(local, byPosition);
  byPosition[position ?? 0] = {
    template: template.rootRanks!,
    ways,
    pairs,
  };
}
