import type { Form } from '../../../../types/form';
import type { Graph } from '../../../../types/graph';

/**
 * Bind the compiled columns at a new or reused template range.
 * @param form - The mounted form whose coordinate columns are extended.
 * @param graph - The compiled region.
 * @param map - The allocated occurrences by local index.
 * @param first - First local occurrence owned by the range.
 */
export function mountCoordinateColumns(form: Form, graph: Graph, map: readonly number[], first: number): void {
  const { selections, placeChild, readView, installValue, readAccepted, accept, formula } = graph;
  for (let i = first; i < graph.count; i++) {
    const id = map[i];
    form.selectionAt[id] = selections?.get(i);
    form.placeChild[id] = placeChild![i];
    form.readView[id] = readView![i];
    form.installValue[id] = installValue![i];
    form.readAccepted[id] = readAccepted![i];
    form.acceptAt[id] = accept[i];
    form.formulaAt[id] = formula[i];
  }
}
