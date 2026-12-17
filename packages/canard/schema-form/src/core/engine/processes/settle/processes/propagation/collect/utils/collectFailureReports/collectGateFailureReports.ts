import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import { orderByLayout } from '../../../utils/lifetimes/orderByLayout';
import { readGateFailure } from './readGateFailure';

/**
 * Collect current direct expression failures by field, with the actual instance's pointer and live ref.
 * @param state - The compiled rules, final lifetimes and per-operation gate failure records.
 * @returns The distinct failing gates in layout order, the tie-break within an authored declaration.
 */
export function collectGateFailureReports(state: EngineState): Extract<Report, { kind: 'failure' }>[] {
  const form = state.form;
  const failures = form?.gateFailures;
  if (!form || !failures?.size) return [];
  const byOwner = new Map<number, number[]>();
  for (const gate of failures.keys()) {
    const graph = form.template[gate];
    const owner = form.instanceMap[gate][graph.owner[form.local[gate]]];
    const list = byOwner.get(owner) ?? [];
    list.push(gate);
    byOwner.set(owner, list);
  }
  return orderByLayout(form, [], new Set(byOwner.keys())).flatMap((id) =>
    byOwner.get(id)!.map((gate) => readGateFailure(state, form, id, gate, failures.get(gate))));
}
