import type { PropertyDeclaration } from '../../../../../structures/blueprint';

/**
 * Keep at most two of the ways that bring a declaration to a slot. Ways that differ only in their conditions lay the slot out
 * alike: one shows that the declaration is there, and a second that it is not the only one. Whether a way has a condition
 * counts, because declarations without one have to agree on a type.
 * @param declarations - The declarations of a template, one for each way.
 * @returns The first two of each; the same list when none has more.
 */
export function keepTwoWays(
  declarations: readonly PropertyDeclaration[],
): readonly PropertyDeclaration[] {
  if (declarations.length < 3) return declarations;
  const ways = new Map<string, number>();
  const kept = declarations.filter((declaration) => {
    const { schemaPath, role, scope, context, gates } = declaration;
    const supply = [
      schemaPath,
      role,
      scope,
      context,
      gates.length > 0,
      declaration.isAdmissionOnly === true,
      declaration.isUnstatedTag === true,
      declaration.isValidationOnly,
    ].join(' ');
    const count = ways.get(supply) ?? 0;
    ways.set(supply, count + 1);
    return count < 2;
  });
  return kept.length === declarations.length ? declarations : kept;
}
