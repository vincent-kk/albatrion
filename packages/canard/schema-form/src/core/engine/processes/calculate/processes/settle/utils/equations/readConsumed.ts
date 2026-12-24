import type { Graph } from '../../../../structures/graph/types/graph';
import type { FormReading } from '../../../../structures/state/types/formReading';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { readShownFact } from './selection/readShownFact';

/**
 * Read the arguments a compiled expression consumes (MODEL 202, 220). Conditions, formulas and presentation rules read
 * an address alike: what the form shows there.
 * @param isSelected - Whether a selection chooses the formula; the chosen expression then leads the facts.
 * @param raws - The arguments that read a target's admitted source instead of its value, if any.
 * @param state - The form as it is read.
 * @param id - The occurrence of the reached expression.
 * @param graph - Its compiled template.
 * @param local - Its coordinate in that template.
 * @returns The ordered facts, compared with those of the last evaluation.
 */
export function readConsumed(
  isSelected: boolean,
  raws: ReadonlyMap<number, boolean> | undefined,
  state: FormReading,
  id: number,
  graph: Graph,
  local: number,
): unknown[] {
  const derived = isSelected ? readSelection(state, id)?.derived : undefined;
  const reads = derived?.reads ?? graph.reads[local];
  const instance = state.instanceMap[id];
  const facts: unknown[] = derived ? [derived.expression] : [];
  for (const read of reads)
    facts.push(readShownFact(state, instance[read], raws?.get(read) === true));
  return facts;
}
