import {
  GUARD_CONDITION_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import type { CompileUnit } from '../../../../types/compileUnit';
import type { GateInput, ReadInput } from '../../../../../../structures/contract/types/graphInput';
import { REFUSAL_DEPENDENCY } from '../../../../constants/compileRefusal';
import {
  CONDITION_EXPRESSION_KEY,
  CONDITION_PROPERTY_KEY,
} from '../../../../constants/gateCondition';
import { resolveArgument } from '../resolveArgument';
import { resolveRead } from '../resolveRead';

/**
 * Bind each argument in authored order. A named guard can read an undeclared key as absence.
 * @param unit - Template of the guard's host.
 * @param gate - Authored condition.
 * @param host - Local occurrence of its host.
 * @param context - Context coordinate in the root graph.
 * @returns One coordinate per argument, with -1 for an absent name, or a refusal.
 */
export function bindConditionReads(unit: CompileUnit, { condition }: GateInput, host: number, context: number): number[] | string {
  const resolved = conditionInputs(condition).map((input) =>
    (GUARD_CONDITION_KEY in condition ? resolveRead : resolveArgument)(unit, input, host, context));
  const reads: number[] = [];
  for (const read of resolved) {
    if (typeof read === 'number') reads.push(read);
    else if (GUARD_CONDITION_KEY in condition && read === REFUSAL_DEPENDENCY) reads.push(-1);
    else return read;
  }
  return reads;
}

/** Return the read tuple of the authored condition. */
function conditionInputs(condition: GateInput['condition']): readonly ReadInput[] {
  if (CONDITION_EXPRESSION_KEY in condition) return condition.expression.reads;
  if (CONDITION_PROPERTY_KEY in condition) return [{ climbSteps: 0, steps: [condition.property] }];
  if (GUARD_CONDITION_KEY in condition) return (condition.names ?? [undefined]).map((name) =>
    ({ climbSteps: 0, steps: name === undefined ? [] : [name] }));
  return [];
}
