import type { Form } from '../../../../../structures/state/types/form';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { evaluate } from '../evaluate';
import { evaluateSelectedDerived } from '../selection/evaluateSelectedDerived';

/** Evaluate the derived declaration currently attached to a compiled selection field. */
export function evaluateSelected(form: Form, id: number, consumed: unknown[], graph: Graph, local: number): unknown {
  if (form.manual) return form.stored[form.slot[id]];
  const derived = readSelection(form, id)?.derived;
  return derived ? evaluateSelectedDerived(form, id, derived, consumed) : evaluate(form, id, consumed, graph, local);
}
