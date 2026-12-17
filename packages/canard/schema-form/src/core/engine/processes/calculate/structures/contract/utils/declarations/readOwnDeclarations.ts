import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { ContributionInput } from '../../types/contributionInput';

/**
 * Read the declarations a field makes itself. Controls other fields address to it and group elements are declarations
 * too, but they change the field's rules and never its schema.
 * @param selections - Selected contributions in total order
 * @returns The own declarations, in the same order
 */
export function readOwnDeclarations(
  selections: readonly ContributionInput[],
): PropertyDeclaration[] {
  return selections
    .filter(({ host }) => host.climbSteps === 0 && host.group === undefined)
    .map(({ authored }) => authored.declaration);
}
