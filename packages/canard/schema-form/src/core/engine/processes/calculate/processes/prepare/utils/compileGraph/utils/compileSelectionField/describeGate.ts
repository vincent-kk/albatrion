import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import {
  GUARD_CONDITION_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import {
  FAILURE_SUBJECT_GUARD,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { GateChain } from '../../../../../../structures/graph/types/graphAdmission';
import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import {
  CONDITION_EXPRESSION_KEY,
  CONDITION_LITERAL_KEY,
  CONDITION_PROPERTY_KEY,
} from '../../../../constants/gateCondition';

/**
 * Describe a condition independently of the reading child.
 * @param gate - The declaration at its authored host.
 * @param position - Host coordinate for the first gate, then relative distance from the consuming gate.
 * @returns A structural identity including all ordered and signed prerequisites.
 */
export function describeGate(gate: GateInput, position = 0): GateChain {
  const { condition, schemaPath } = gate;
  const shape = CONDITION_EXPRESSION_KEY in condition ? CONDITION_EXPRESSION_KEY : CONDITION_PROPERTY_KEY in condition ? CONTROL_KEY.discriminator : GUARD_CONDITION_KEY in condition ? FAILURE_SUBJECT_GUARD : CONDITION_LITERAL_KEY;
  const prerequisites: GateChain[3] = gate.prerequisites.map((required) => [
    required.negated,
    describeGate(required, required.host.climbSteps - gate.host.climbSteps),
  ]);
  return [schemaPath, shape, position, prerequisites];
}
