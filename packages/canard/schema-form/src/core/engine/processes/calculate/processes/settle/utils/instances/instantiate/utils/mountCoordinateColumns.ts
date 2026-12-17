import type { Form } from '../../../../../../structures/state/types/form';
import type { Graph } from '../../../../../../structures/graph/types/graph';

/**
 * Bind the compiled columns at a new or reused template range.
 * @param form - The mounted form whose coordinate columns are extended.
 * @param graph - The compiled region.
 * @param map - The allocated occurrences by local index.
 * @param first - First local occurrence owned by the range.
 */
export function mountCoordinateColumns(form: Form, graph: Graph, map: readonly number[], first: number): void {
  const { selections, placeChild, readView, installValue, readAccepted, accept, formula } = graph;
  for (let occurrence = first; occurrence < graph.count; occurrence++) {
    const id = map[occurrence];
    form.selectionAt[id] = selections?.get(occurrence);
    form.placeChild[id] = placeChild![occurrence];
    form.readView[id] = readView![occurrence];
    form.installValue[id] = installValue![occurrence];
    form.readAccepted[id] = readAccepted![occurrence];
    form.acceptAt[id] = accept[occurrence];
    form.formulaAt[id] = formula[occurrence];
  }
}
