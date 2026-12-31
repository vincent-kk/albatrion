import { NEVER_THREW } from '../../../../structures/graph/constants/formulaFacts';
import type { Graph } from '../../../../structures/graph/types/graph';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { FormReading } from '../../../../structures/state/types/formReading';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { readShownFact } from './selection/readShownFact';

/**
 * Read what a field remembers of the formula that applies to it: what the values belong to, then one value for each argument
 * and one for each watched path (`FACT_VALUES`). Two arguments with one address have two values, so the order of the values is
 * that of the declaration in every template that has it.
 * @param state - The form as it is read.
 * @param id - The field, which has a formula in effect.
 * @param graph - Its compiled template.
 * @param local - Its coordinate in that template.
 * @param readArgument - Reads an argument whose supplier changes with the place (`readRecursiveConsumed`).
 * @returns The facts of a run that has not thrown.
 */
export function readFormulaFacts(
  state: FormReading,
  id: number,
  graph: Graph,
  local: number,
  readArgument?: (read: number) => unknown,
): unknown[] {
  const { derived, watch } =
    graph.formulaSites[local] ?? readSelection(state, id)!;
  const instance = state.instanceMap[id];
  const own = derived!.reads;
  const watched = watch?.reads ?? EMPTY_LIST;
  const facts: unknown[] = [derived!.expression, watch?.paths, NEVER_THREW];
  for (let at = 0; at < own.length + watched.length; at++) {
    const read = at < own.length ? own[at] : watched[at - own.length];
    facts.push(
      readArgument ? readArgument(read) : readShownFact(state, instance[read]),
    );
  }
  return facts;
}
