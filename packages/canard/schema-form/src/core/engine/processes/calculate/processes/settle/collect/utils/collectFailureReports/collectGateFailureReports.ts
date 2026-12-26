import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import { orderByLayout } from '../../../utils/lifetimes/orderByLayout';
import { readGateFailure } from './readGateFailure';

/**
 * Collect current direct expression failures by field, with the actual instance's pointer and live ref.
 * @param engineState - The compiled rules, final lifetimes and per-operation gate failure records.
 * @returns The distinct failing gates in layout order, the tie-break within an authored declaration.
 */
export function collectGateFailureReports(engineState: EngineState): Extract<Report, { kind: 'failure' }>[] {
  const state = engineState.state;
  const failures = state?.gateFailures;
  if (!state || !failures?.size) return [];
  const byOwner = new Map<number, number[]>();
  for (const gate of failures.keys()) {
    const graph = state.template[gate];
    const owner = state.instanceMap[gate][graph.owner[state.local[gate]]];
    const list = byOwner.get(owner) ?? [];
    list.push(gate);
    byOwner.set(owner, list);
  }
  return orderByLayout(state, [], new Set(byOwner.keys())).flatMap((id) =>
    byOwner.get(id)!.map((gate) => readGateFailure(engineState, state, id, gate, failures.get(gate))));
}
