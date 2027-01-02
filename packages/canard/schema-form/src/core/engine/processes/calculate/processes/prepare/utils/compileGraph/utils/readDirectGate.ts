import type { ContributionInput, GateInput } from '../../../../../structures/contract/types/graphInput';
import { ACTIVE_CONTROL_SCHEMA_SUFFIX } from '../../../constants/gateCondition';

/**
 * Identify the authored active decision of a declaration. Earlier conditions can be inherited from its ancestors.
 * @param contribution - The declaration whose own gate would control the field.
 * @returns Its own gate, when present.
 */
export function readDirectGate(contribution: ContributionInput): GateInput | undefined {
  const gate = contribution.gates.at(-1);
  return gate?.schemaPath === contribution.schemaPath + ACTIVE_CONTROL_SCHEMA_SUFFIX && gate.host.climbSteps === 0 ? gate : undefined;
}
