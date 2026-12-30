import type { CompileUnit } from '../../../../types/compileUnit';
import { findStanding } from '../findStanding';

/**
 * Let the graph of a unit tell where its declarations stand, for what is ordered by rank across fields (`createRankReader`).
 * @param unit - The unit, after its rules are bound.
 */
export function publishStandings(unit: CompileUnit): void {
  const { graph, walked } = unit;
  graph.standings = {
    find: (local, edge, contribution) => ({
      ...findStanding(
        unit,
        { parent: graph.parent[local], edge },
        contribution,
      ),
      position: 0,
    }),
    walked,
  };
}
