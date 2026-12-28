import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { GraphInput } from '../../../../../../structures/contract/types/graphInput';
import type { TemplateUse } from '../../../../../../structures/graph/types/templateUse';
import { type RankScope, climbRank } from '../../../../../../structures/graph/utils/ranks/climbRank';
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
 * several conditions bring has the rank of the last way that applies.
 * @param root - The root graph; marked when there is such a template.
 * @param scope - The compiled form; its graphs gain the ranks.
 */
export function bindPlacedRanks(root: Graph, scope: CompiledRankScope): void {
  for (const [template, uses] of scope.uses) {
    if (!template.isRankedByPlace) continue;
    root.hasPlacedRanks = true;
    for (const use of uses) bindRanksAt(scope, use);
  }
}

/** Bind what the ranks become at one place. */
function bindRanksAt(scope: CompiledRankScope, use: PlacedUse): void {
  const { graph, local, position, place } = use;
  const { candidates, chosenWays, sites, template } = place;
  const { conditions, pairs } = chosenWays!;
  const { readRank } = scope;
  const ways = sites.map((site, index) =>
    site.ways.map((way, at) => ({
      root: way.root,
      position: way.position,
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
