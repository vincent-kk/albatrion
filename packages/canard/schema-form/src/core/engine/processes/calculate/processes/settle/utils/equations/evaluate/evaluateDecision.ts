import type { State } from '../../../../../structures/state/types/state';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { recordRuleFailure } from './recordRuleFailure';

/** Evaluate a compiled boolean expression on the facts read in this Solve. */
export function evaluateDecision(state: State, id: number, consumed: unknown[], graph: Graph, local: number): unknown {
  const { view } = graph;
  const reads = graph.reads[local];
  for (let readIndex = 0; readIndex < reads.length; readIndex++) view[reads[readIndex]] = consumed[readIndex];
  try {
    const value = graph.formula[local]!(view);
    state.ruleFailures?.delete(id);
    return !!value;
  } catch (cause) {
    return recordRuleFailure(state, id, cause, false);
  }
}
