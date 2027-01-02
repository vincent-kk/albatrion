import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { ContributionInput } from '../../types/contributionInput';
import { isOwnDeclaration } from './isOwnDeclaration';

/**
 * Read the declarations a field makes itself. Controls other fields address to it and group elements are declarations
 * too, but they change the field's rules and never its schema. A declaration without a type belongs to every layout of the field
 * and is selected with each; it is one declaration. So is one whose structure gives a layout its kind on one way and stands beside a
 * type of another kind on another one: the copy that has the kind tells what the field is.
 * @param selections - Selected contributions in total order
 * @returns The own declarations in the same order, each once
 */
export function readOwnDeclarations(
  selections: readonly ContributionInput[],
): PropertyDeclaration[] {
  if (selections.length === 1)
    return isOwnDeclaration(selections[0]) ? [selections[0].authored.declaration] : [];
  const byId = new Map<number, PropertyDeclaration>();
  for (const selection of selections) {
    if (!isOwnDeclaration(selection)) continue;
    const { declaration } = selection.authored;
    const known = byId.get(declaration.id);
    if (!known || (!known.ownTypes && declaration.ownTypes))
      byId.set(declaration.id, declaration);
  }
  return [...byId.values()];
}

