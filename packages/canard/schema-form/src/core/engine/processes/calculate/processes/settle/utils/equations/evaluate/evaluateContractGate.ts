import type { State } from '../../../../../structures/state/types/state';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { recordRuleFailure } from './recordRuleFailure';

/** Evaluate a contract gate whose prerequisites hold (`decideGate`). */
export function evaluateContractGate(state: State, id: number, consumed: unknown[], graph: Graph, local: number): unknown {
  try {
    const value = graph.formula[local]!(consumed);
    state.gateFailures?.delete(id);
    return !!value;
  } catch (cause) {
    return recordRuleFailure(state, id, cause, true);
  }
}
