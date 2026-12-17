import { GATE, LEAF } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import {
  evaluate,
  evaluateContractGate,
  evaluateDecision,
  evaluateLayout,
  readConsumed,
} from '../../../../../propagation';


import { bindArgumentReaders } from './bindEquations/bindArgumentReaders';

/** Attach each equation's argument traversal, evaluator and any gate prerequisites. */
export function bindEquations(graph: Graph, contractGates: boolean): void {
  graph.readConsumed = new Array<NonNullable<Graph['readConsumed']>[number]>(graph.count).fill(readConsumed);
  graph.evaluate = new Array<NonNullable<Graph['evaluate']>[number]>(graph.count).fill(evaluate);
  for (let local = 0; local < graph.count; local++) {
    if (!graph.formula[local]) continue;
    const kind = graph.kind[local];
    if (kind === LEAF) continue;
    graph.evaluate[local] = kind === GATE && contractGates
      ? evaluateContractGate.bind(undefined, graph.gatePrerequisites?.get(local) ?? [])
      : evaluateDecision;
  }
  for (const local of graph.layoutFormulas?.keys() ?? []) graph.evaluate[local] = evaluateLayout;
  bindArgumentReaders(graph);
}
