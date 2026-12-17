import { THREW } from '../../../constants/threw';
import type { Form } from '../../../../../structures/state/types/form';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { evaluate } from '../evaluate';

/** Keep an explicitly loaded extent after evaluating its calculated container. */
export function evaluateLayout(form: Form, id: number, consumed: unknown[], graph: Graph, local: number): unknown {
  const isProtected = form.loading && form.injections?.loadedContainers.has(id);
  const result = evaluate(form, id, consumed, graph, local);
  return result !== THREW && isProtected
    ? form.stored[form.slot[id]]
    : result;
}
