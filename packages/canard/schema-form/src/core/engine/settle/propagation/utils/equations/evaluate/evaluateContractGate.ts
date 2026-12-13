import type { Form } from '../../../types/form';
import type { Graph } from '../../../types/graph';
import { recordRuleFailure } from './recordRuleFailure';

/** Evaluate a contract gate after its compiled prerequisite decisions have passed. */
export function evaluateContractGate(prerequisites: readonly number[], form: Form, id: number, consumed: unknown[], graph: Graph, local: number): unknown {
  const { view } = graph;
  const reads = graph.reads[local];
  for (let i = 0; i < reads.length; i++) view[reads[i]] = consumed[i];
  for (const required of prerequisites) if (view[required] !== true) return false;
  try {
    const value = graph.formula[local]!(view);
    form.gateFailures?.delete(id);
    return !!value;
  } catch (cause) {
    return recordRuleFailure(form, id, cause, true);
  }
}
