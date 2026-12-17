import type { State } from '../../../../../structures/state/types/state';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { recordRuleFailure } from './recordRuleFailure';

/** Evaluate a contract gate after its compiled prerequisite decisions have passed. */
export function evaluateContractGate(prerequisites: readonly number[], state: State, id: number, consumed: unknown[], graph: Graph, local: number): unknown {
  const { view } = graph;
  const reads = graph.reads[local];
  for (let readIndex = 0; readIndex < reads.length; readIndex++) view[reads[readIndex]] = consumed[readIndex];
  for (const required of prerequisites) if (view[required] !== true) return false;
  try {
    const value = graph.formula[local]!(view);
    state.gateFailures?.delete(id);
    return !!value;
  } catch (cause) {
    return recordRuleFailure(state, id, cause, true);
  }
}
