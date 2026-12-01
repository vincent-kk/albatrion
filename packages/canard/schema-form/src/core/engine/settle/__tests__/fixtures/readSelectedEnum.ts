import { isDeepStrictEqual } from 'node:util';

import type { BlueprintNode, PropertyDeclaration } from '../../../blueprint';
import type { FieldReading } from '../../types/solvedState';
import { readStorageTemplates } from '../../utils/sources/readStorageTemplates';

/**
 * Read the enum implied by the declarations selected at one published address.
 * @param field - Address and selected declaration IDs in authored order
 * @param root - Authored layouts contributing declarations at that address
 * @returns Their enum intersection, an empty enum for conflicting consts, or undefined
 */
export function readSelectedEnum(
  field: FieldReading,
  root: BlueprintNode,
): readonly unknown[] | undefined {
  const declarations = new Map<number, PropertyDeclaration>();
  for (const template of readStorageTemplates(root, field.path))
    for (const declaration of template.declarations)
      declarations.set(declaration.id, declaration);
  const selected = [...new Set(field.selectedDeclarationIds)].flatMap((id) => {
    const declaration = declarations.get(id);
    return declaration ? [declaration] : [];
  });
  const declarationCount = selected.filter(
    ({ role }) => role === 'declaration',
  ).length;
  let enumeration: readonly unknown[] | undefined;
  let constant: unknown;
  for (const { context, role, schema } of selected) {
    if (
      typeof schema === 'boolean' ||
      (context === 'declaration' &&
        (role !== 'declaration' || declarationCount !== 1))
    )
      continue;
    if (schema.const !== undefined) {
      if (constant !== undefined && !isDeepStrictEqual(constant, schema.const))
        return [];
      constant = schema.const;
    }
    const values = schema.enum;
    if (Array.isArray(values))
      enumeration = enumeration
        ? enumeration.filter((value) =>
            values.some((candidate) => isDeepStrictEqual(value, candidate)),
          )
        : values;
  }
  return enumeration;
}
