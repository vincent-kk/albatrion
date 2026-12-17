import type { Form } from '../../../../structures/state/types/form';
import type { Graph } from '../../../../structures/graph/types/graph';
import { readOutput } from '../../../../structures/state/utils/readings/readOutput';

/**
 * Read the fixed occurrences a compiled equation consumes (MODEL 202, 220).
 * @param form - The mounted form and its current outputs.
 * @param id - The occurrence of the reached equation.
 * @param graph - The equation's compiled template.
 * @param local - The equation's coordinate in that template.
 * @returns The ordered tuple that becomes the equation's comparison key.
 */
export function readConsumed(form: Form, id: number, graph: Graph, local: number): unknown[] {
  const reads = graph.reads[local];
  const instance = form.instanceMap[id];
  const consumed = new Array<unknown>(reads.length);
  for (let readIndex = 0; readIndex < reads.length; readIndex++) consumed[readIndex] = readOutput(form, instance[reads[readIndex]]);
  return consumed;
}
