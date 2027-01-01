import type { FieldFacts } from '../../../../../../structures/graph/types/compiledGraph';
import type { CompileUnit, StandingUnit } from '../../../../types/compileUnit';
import { findStanding } from '../findStanding';

/**
 * Let the graph of a unit tell where its declarations stand, for what is ordered by rank across fields (`createRankReader`).
 * @param unit - The unit, after its rules are bound. The graph keeps of it what tells the standings, and not the unit.
 * @param facts - The bound facts of its fields.
 */
export function publishStandings(
  {
    graph,
    walkedDeclarations,
    standings,
    headCount,
    givingRoots,
    selectionCandidates,
    rootPrefixes,
    compilation: { placeStanding, readRank },
  }: CompileUnit,
  facts: readonly FieldFacts[],
): void {
  const lasting: StandingUnit = {
    graph,
    standings,
    headCount,
    givingRoots,
    selectionCandidates,
    rootPrefixes,
    drafts: facts,
    compilation: { placeStanding, readRank },
  };
  graph.standings = {
    find: (local, edge, contribution) => ({
      ...findStanding(
        lasting,
        { parent: graph.parent[local], edge },
        contribution,
      ),
      position: 0,
    }),
    walkedDeclarations: walkedDeclarations,
  };
}
