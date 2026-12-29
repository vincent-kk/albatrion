import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../types/compileUnit';
import { CONDITION_WAYS_KEY } from '../../../../constants/gateCondition';
import { addAnswer } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/addAnswer';
import { readNeeds } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/readNeeds';
import { bindSelectionGate } from './bindSelectionGate';
import { getGateRegistry } from './getGateRegistry';
import { makeGateCoordinate } from './makeGateCoordinate';

/** The condition of a declaration that several ways bring. */
type JoinedGate = GateInput & {
  readonly condition: Extract<GateInput['condition'], { readonly ways: number }>;
};

/** Tell a condition that holds while one of several ways to a declaration is open. */
export const isJoinedGate = (gate: GateInput): gate is JoinedGate =>
  CONDITION_WAYS_KEY in gate.condition;

/**
 * Bind the condition of a declaration that several ways bring to an occurrence that is decided from theirs. Everything that
 * asks the same ways at one host shares it, so nested ways cost one occurrence for each declaration.
 * @param unit - The template of the declaration.
 * @param host - Where the condition is told from.
 * @param gate - The condition.
 * @param context - The occurrence of the context in the root unit.
 * @param isGuard - Whether it is asked at the address of the declaration itself. An `active` that hides the whole field is left
 *   out there: the declaration of the field that states it hides the field (`GateInput.decidesField`).
 * @returns The occurrence, or undefined when a way is open always.
 */
export function bindJoinedGate(
  unit: CompileUnit,
  host: number,
  { condition: { ways, lists } }: JoinedGate,
  context: number,
  isGuard = false,
): number | undefined {
  const registry = getGateRegistry(unit, host);
  const name = [CONDITION_WAYS_KEY, ways, isGuard].join(' ');
  if (registry.has(name)) return registry.get(name);
  const bound = lists.map((list) =>
    list.flatMap((each) => {
      if (isGuard && each.decidesField) return [];
      if (!isGuard || !isJoinedGate(each) || each.host.climbSteps > 0)
        return [bindSelectionGate(unit, host, each, context)];
      const occurrence = bindJoinedGate(unit, host, each, context, true);
      return occurrence === undefined ? [] : [makeGateCoordinate(occurrence, each)];
    }),
  );
  if (bound.some(({ length }) => length === 0)) return undefined;
  const occurrence = addAnswer(unit, host, readNeeds(bound.flat()), (holds) =>
    bound.some((list) => list.every(holds)),
  );
  registry.set(name, occurrence);
  (unit.graph.joinedGates ??= new Map()).set(occurrence, bound);
  return occurrence;
}
