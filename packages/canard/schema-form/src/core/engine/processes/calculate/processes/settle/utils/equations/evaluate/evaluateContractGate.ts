import type { State } from '../../../../../structures/state/types/state';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { recordRuleFailure } from './recordRuleFailure';

/** Evaluate a contract gate after its prerequisite decisions, given by their places among the consumed facts, have passed. */
export function evaluateContractGate(prerequisites: readonly number[], state: State, id: number, consumed: unknown[], graph: Graph, local: number): unknown {
  for (const place of prerequisites) if (consumed[place] !== true) return false;
  try {
    const value = graph.formula[local]!(consumed);
    state.gateFailures?.delete(id);
    return !!value;
  } catch (cause) {
    return recordRuleFailure(state, id, cause, true);
  }
}
