import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { ContributionInput } from '../../types/contributionInput';

/**
 * Read the declarations a field makes itself. Controls other fields address to it and group elements are declarations
 * too, but they change the field's rules and never its schema. A declaration without a type belongs to every layout of the field
 * and is selected with each; it is one declaration.
 * @param selections - Selected contributions in total order
 * @returns The own declarations in the same order, each once
 */
export function readOwnDeclarations(
  selections: readonly ContributionInput[],
): PropertyDeclaration[] {
  const byId = new Map<number, PropertyDeclaration>();
  for (const { host, authored } of selections) {
    if (host.climbSteps !== 0 || host.group !== undefined) continue;
    if (!byId.has(authored.declaration.id))
      byId.set(authored.declaration.id, authored.declaration);
  }
  return [...byId.values()];
}
