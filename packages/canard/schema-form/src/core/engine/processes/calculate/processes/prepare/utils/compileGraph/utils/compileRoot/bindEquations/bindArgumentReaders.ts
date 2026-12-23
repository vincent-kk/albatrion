import {
  GATE,
  LEAF,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../structures/graph/types/graph';
import {
  evaluateSelected,
  readBoundFacts,
  readConditionFacts,
  readRecursiveConsumed,
} from '../../../../../../settle';

/** Replace default argument readers where the compiled reads carry attached or recursive bindings. */
export function bindArgumentReaders(graph: Graph): void {
  const { evaluate, readConsumed, recursiveReads } = graph;
  for (const [local, inputs] of graph.gateArgumentReads ?? [])
    readConsumed![local] = readBoundFacts.bind(undefined, false, inputs);
  for (let local = 0; local < graph.count; local++)
    if (graph.kind[local] === GATE)
      readConsumed![local] = readConditionFacts.bind(
        undefined,
        graph.gateArgumentReads?.get(local),
      );
  for (const local of graph.selections?.keys() ?? []) {
    if (graph.kind[local] !== LEAF) continue;
    evaluate![local] = evaluateSelected;
    readConsumed![local] = readBoundFacts.bind(
      undefined,
      true,
      graph.gateArgumentReads?.get(local),
    );
  }
  if (!recursiveReads) return;
  const readRecursive = readRecursiveConsumed.bind(undefined, recursiveReads);
  for (let local = 0; local < graph.count; local++)
    if (
      graph.reads[local].some((read) => recursiveReads.has(read - graph.count))
    )
      readConsumed![local] = readRecursive;
}
