import {
  GUARD_CONDITION_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import type { CompileUnit } from '../../../../types/compileUnit';
import type { GateInput, ReadInput } from '../../../../../../structures/contract/types/graphInput';
import {
  CONDITION_EXPRESSION_KEY,
  CONDITION_PROPERTY_KEY,
} from '../../../../constants/gateCondition';
import { resolveArgument } from '../resolveArgument';

/**
 * Bind each argument in authored order. Every kind of condition reads an address alike, also one without a field.
 * @param unit - Template of the condition's host.
 * @param gate - Authored condition.
 * @param host - Local occurrence of its host.
 * @param context - Context coordinate in the root graph.
 * @returns One coordinate per argument, or a refusal.
 */
export function bindConditionReads(unit: CompileUnit, { condition }: GateInput, host: number, context: number): number[] | string {
  const reads: number[] = [];
  for (const input of conditionInputs(condition)) {
    const read = resolveArgument(unit, input, host, context);
    if (typeof read === 'string') return read;
    reads.push(read);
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
