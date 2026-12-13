import type { Form } from '../../../types/form';
import type { Graph } from '../../../types/graph';
import { readOutput } from '../../readings/readOutput';
import { readSelection } from '../../selections/readSelection';
import { readGateFact } from '../selection/readGateFact';

/** Read arguments whose equation has a dynamic declaration or consumes a gate's source view. */
export function readBoundFacts(isSelected: boolean, inputs: ReadonlyMap<number, boolean> | undefined, form: Form, d: number, graph: Graph, local: number): unknown[] {
  const derived = isSelected ? readSelection(form, d)?.derived : undefined;
  const reads = derived?.reads ?? graph.reads[local];
  const m = form.inst[d];
  const offset = derived === undefined ? 0 : 1;
  const c = new Array<unknown>(reads.length + offset);
  if (derived) c[0] = derived.expression;
  for (let i = 0; i < reads.length; i++) {
    const read = reads[i];
    const raw = inputs?.get(read);
    c[i + offset] = raw === undefined ? readOutput(form, m[read]) : readGateFact(form, m[read], raw);
  }
  return c;
}
