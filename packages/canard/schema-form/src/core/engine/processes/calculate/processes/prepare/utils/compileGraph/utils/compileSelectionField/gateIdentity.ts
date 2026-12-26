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
 * Identify a condition by its authored address, condition shape and resolved host.
 * @param gate - The condition's input, before contribution polarity.
 * @param host - The resolved host's address.
 * @returns The condition's identity within its graph.
 */
export function gateIdentity(gate: GateInput, host: number): string {
  const { condition, schemaPath } = gate;
  const shape = CONDITION_EXPRESSION_KEY in condition ? CONDITION_EXPRESSION_KEY : CONDITION_PROPERTY_KEY in condition ? CONTROL_KEY.discriminator : GUARD_CONDITION_KEY in condition ? FAILURE_SUBJECT_GUARD : CONDITION_LITERAL_KEY;
  return JSON.stringify([schemaPath, shape, host]);
}
