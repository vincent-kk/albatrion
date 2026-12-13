import type { Form } from '../../../types/form';
import type { Graph } from '../../../types/graph';
import { recordRuleFailure } from './recordRuleFailure';

/** Evaluate a compiled boolean expression on the facts read in this Solve. */
export function evaluateDecision(form: Form, id: number, consumed: unknown[], graph: Graph, local: number): unknown {
  const { view } = graph;
  const reads = graph.reads[local];
  for (let i = 0; i < reads.length; i++) view[reads[i]] = consumed[i];
  try {
    return !!graph.formula[local]!(view);
  } catch (cause) {
    return recordRuleFailure(form, id, cause, false);
  }
}
