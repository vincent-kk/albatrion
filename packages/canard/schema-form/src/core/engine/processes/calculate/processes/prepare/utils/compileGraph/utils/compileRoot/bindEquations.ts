import {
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

/** Attach each equation's argument traversal, evaluator and any gate prerequisites. */
export function bindEquations(graph: Graph, contractGates: boolean): void {
  graph.evaluate = new Array<NonNullable<Graph['evaluate']>[number]>(
    graph.count,
  ).fill(evaluate);
  for (let local = 0; local < graph.count; local++) {
    if (!graph.formula[local]) continue;
    const kind = graph.kind[local];
    if (kind === LEAF) continue;
    graph.evaluate[local] =
      kind === GATE && contractGates
        ? evaluateContractGate.bind(
            undefined,
            (graph.gatePrerequisites?.get(local) ?? []).map((required) =>
              graph.reads[local].indexOf(required),
            ),
          )
        : evaluateDecision;
  }
  bindArgumentReaders(graph);
}
