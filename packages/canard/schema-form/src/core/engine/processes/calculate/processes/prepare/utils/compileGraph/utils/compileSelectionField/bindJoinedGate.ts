import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../types/compileUnit';
import { CONDITION_WAYS_KEY } from '../../../../constants/gateCondition';
import { addAnswer } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/addAnswer';
import { readNeeds } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/readNeeds';
import { bindSelectionGate } from './bindSelectionGate';
import { getGateRegistry } from './getGateRegistry';
import { nameGate } from './nameGate';

/** A condition that joins others. */
type JoinedGate = GateInput & {
  readonly condition: Extract<GateInput['condition'], { readonly ways: number }>;
};

/** Tell a condition that holds while one of several lists of conditions does. */
export const isJoinedGate = (gate: GateInput): gate is JoinedGate =>
  CONDITION_WAYS_KEY in gate.condition;

/**
 * Bind a joined condition to an occurrence that is decided from the ones it joins. Everything that asks the same lists at one
 * host shares it, so nested ones cost one occurrence each.
 * @param unit - The template of the declaration.
 * @param host - Where the condition is told from.
 * @param gate - The condition.
 * @param context - The occurrence of the context in the root unit.
 */
export function bindJoinedGate(
  unit: CompileUnit,
  host: number,
  gate: JoinedGate,
  context: number,
): number {
  const registry = getGateRegistry(unit, host);
  const name = nameGate(gate);
  const known = registry.get(name);
  if (known !== undefined) return known;
  const bound = gate.condition.lists.map((list) =>
    list.map((each) => bindSelectionGate(unit, host, each, context)),
  );
  const occurrence = addAnswer(unit, host, readNeeds(bound.flat()), (holds) =>
    bound.some((list) => list.every(holds)),
  );
  registry.set(name, occurrence);
  (unit.graph.joinedGates ??= new Map()).set(occurrence, bound);
  return occurrence;
}
