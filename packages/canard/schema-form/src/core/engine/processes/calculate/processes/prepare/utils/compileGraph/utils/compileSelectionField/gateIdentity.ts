import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import {
  GUARD_CONDITION_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import {
  FAILURE_SUBJECT_GUARD,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import {
  CONDITION_EXPRESSION_KEY,
  CONDITION_LITERAL_KEY,
  CONDITION_PROPERTY_KEY,
} from '../../../../constants/gateCondition';

/**
 * Share a decision only when the same prerequisites enable it at the same host.
 * @param gate - The condition's input, before contribution polarity.
 * @param host - The resolved host's address, or zero when the registry already separates hosts.
 * @returns The condition's identity within its graph.
 */
export function gateIdentity(gate: GateInput, host = 0): string {
  return JSON.stringify(describeGate(gate, host));
}

/** Each prerequisite is relative to the condition that needs it, independent of the reading child. */
function describeGate(gate: GateInput, position: number): unknown[] {
  const { condition, schemaPath } = gate;
  const shape = CONDITION_EXPRESSION_KEY in condition ? CONDITION_EXPRESSION_KEY : CONDITION_PROPERTY_KEY in condition ? CONTROL_KEY.discriminator : GUARD_CONDITION_KEY in condition ? FAILURE_SUBJECT_GUARD : CONDITION_LITERAL_KEY;
  const prerequisites = gate.prerequisites.map((required) => [
    required.negated,
    describeGate(required, required.host.climbSteps - gate.host.climbSteps),
  ]);
  return [schemaPath, shape, position, prerequisites];
}
