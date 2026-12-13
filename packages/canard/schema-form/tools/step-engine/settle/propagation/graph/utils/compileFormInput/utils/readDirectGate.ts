import type { ContributionInput, GateInput } from '../../../../../types/engineContract/formInput';

/**
 * Identify the authored active decision of a declaration. Earlier conditions can be inherited from its ancestors.
 * @param contribution - The declaration whose own gate would control the field.
 * @returns Its own gate, when present.
 */
export function readDirectGate(contribution: ContributionInput): GateInput | undefined {
  const gate = contribution.gates.at(-1);
  return gate?.schemaPath === contribution.schemaPath + '/controls/active' && gate.host.climbSteps === 0 ? gate : undefined;
}
