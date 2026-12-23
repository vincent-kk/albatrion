import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { readOutput } from '../../../../../structures/state/utils/readings/readOutput';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { readGateFact } from '../selection/readGateFact';

/** Read arguments whose equation has a dynamic declaration or consumes a gate's source view. */
export function readBoundFacts(isSelected: boolean, inputs: ReadonlyMap<number, boolean> | undefined, state: FormReading, id: number, graph: Graph, local: number): unknown[] {
  const derived = isSelected ? readSelection(state, id)?.derived : undefined;
  const reads = derived?.reads ?? graph.reads[local];
  const instanceMap = state.instanceMap[id];
  const offset = derived === undefined ? 0 : 1;
  const consumed = new Array<unknown>(reads.length + offset);
  if (derived) consumed[0] = derived.expression;
  for (let readIndex = 0; readIndex < reads.length; readIndex++) {
    const read = reads[readIndex];
    const raw = inputs?.get(read);
    consumed[readIndex + offset] = raw === undefined ? readOutput(state, instanceMap[read]) : readGateFact(state, instanceMap[read], raw);
  }
  return consumed;
}
