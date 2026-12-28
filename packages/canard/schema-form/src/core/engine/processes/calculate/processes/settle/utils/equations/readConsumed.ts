import type { Graph } from '../../../../structures/graph/types/graph';
import type { FormReading } from '../../../../structures/state/types/formReading';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { readShownFact } from './selection/readShownFact';

/**
 * Read the arguments a compiled expression consumes. Conditions, formulas and presentation rules read
 * an address alike: what the form shows there.
 * @param isSelected - Whether a selection chooses the formula.
 * @param state - The form as it is read.
 * @param id - The occurrence of the reached expression.
 * @param graph - Its compiled template.
 * @param local - Its coordinate in that template.
 * @param readArgument - Reads an argument whose supplier changes with the place (`readRecursiveConsumed`).
 * @returns The ordered facts, compared with those of the last evaluation. The expression of a formula leads them, so
 *   another formula at the same address compares as different whatever it reads.
 */
export function readConsumed(
  isSelected: boolean,
  state: FormReading,
  id: number,
  graph: Graph,
  local: number,
  readArgument?: (read: number) => unknown,
): unknown[] {
  const selected = isSelected ? readSelection(state, id) : undefined;
  const derived = selected?.derived;
  const own = derived?.reads ?? graph.reads[local];
  const reads = selected?.watch ? [...own, ...selected.watch] : own;
  const instance = state.instanceMap[id];
  const site = derived?.expression ?? graph.formulaSites[local];
  const facts: unknown[] = site ? [site] : [];
  for (const read of reads)
    facts.push(
      readArgument ? readArgument(read) : readShownFact(state, instance[read]),
    );
  return facts;
}
