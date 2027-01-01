import {
  ABSENT_ROWS,
  GATE,
  LEAF,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import {
  evaluate,
  evaluateContractGate,
  evaluateDecision,
} from '../../../../../settle';
import { bindArgumentReaders } from './bindEquations/bindArgumentReaders';

/** Attach each equation's argument traversal and evaluator. */
export function bindEquations(graph: Graph): void {
  graph.evaluate = new Array<NonNullable<Graph['evaluate']>[number]>(
    graph.count,
  ).fill(evaluate);
  for (let local = 0; local < graph.count; local++) {
    if (!graph.formula[local]) continue;
    const kind = graph.kind[local];
    // What a list shows and where a declaration stands is no yes or no.
    if (
      kind === LEAF ||
      kind === ABSENT_ROWS ||
      graph.standingCells?.has(local)
    )
      continue;
    graph.evaluate[local] =
      kind === GATE ? evaluateContractGate : evaluateDecision;
  }
  bindArgumentReaders(graph);
}
