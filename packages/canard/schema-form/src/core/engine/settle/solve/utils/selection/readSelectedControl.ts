import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { PropertyDeclaration } from '../../../../blueprint';

/** A deciding authored control contribution, including explicit undefined. */
export interface SelectedControl<
  Declaration extends PropertyDeclaration = PropertyDeclaration,
> {
  /** Authored location used for keys, expression lookup and diagnostics. */
  readonly schemaPath: string;
  /** Contribution whose order supplies this control, as the caller's selection typed it. */
  readonly declaration: Declaration;
  /** Literal or original expression syntax. */
  readonly value: unknown;
}

/**
 * Select a single control by key presence in declaration order.
 * @param selected - Currently eligible contributions
 * @param name - Authored control key
 * @returns Last eligible contribution carrying the key
 */
export const readSelectedControl = <
  Declaration extends PropertyDeclaration,
>(
  selected: readonly Declaration[],
  name: string,
): SelectedControl<Declaration> | undefined => {
  const structuralCount = selected.filter(
    ({ role }) => role === 'declaration',
  ).length;
  for (let index = selected.length - 1; index >= 0; index--) {
    const declaration = selected[index];
    const { schema, context, scope } = declaration;
    if (
      scope !== 'node' ||
      (context === 'declaration' && structuralCount !== 1) ||
      typeof schema !== 'object' ||
      !isPlainObject(schema.controls) ||
      !hasOwnProperty(schema.controls, name)
    )
      continue;
    return {
      declaration,
      schemaPath: appendSegment(
        appendSegment(declaration.schemaPath, 'controls'),
        name,
      ),
      value: schema.controls[name],
    };
  }
  return undefined;
};
