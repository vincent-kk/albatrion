import type { Graph } from '../../../../structures/graph/types/graph';
import type { FormReading } from '../../../../structures/state/types/formReading';
import { readShownFact } from './selection/readShownFact';

/**
 * Read the arguments of a condition or a presentation rule. They read an address as formulas do (`readFormulaFacts`): what the
 * form shows there.
 * @param state - The form as it is read.
 * @param id - The occurrence of the reached expression.
 * @param graph - Its compiled template.
 * @param local - Its coordinate in that template.
 * @param readArgument - Reads an argument whose supplier changes with the place (`readRecursiveConsumed`).
 * @returns The ordered facts, compared with those of the last evaluation.
 */
export function readConsumed(
  state: FormReading,
  id: number,
  graph: Graph,
  local: number,
  readArgument?: (read: number) => unknown,
): unknown[] {
  const instance = state.instanceMap[id];
  const facts: unknown[] = [];
  for (const read of graph.reads[local])
    facts.push(
      readArgument ? readArgument(read) : readShownFact(state, instance[read]),
    );
  return facts;
}
