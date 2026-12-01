import { isPlainObject } from '@winglet/common-utils/filter';

import type { BlueprintNode, SchemaTypeName } from '../../../../blueprint';

/** Every JSON kind, in the order an unconstrained field publishes them. */
const allKinds: readonly SchemaTypeName[] = [
  'object',
  'array',
  'string',
  'number',
  'integer',
  'boolean',
  'null',
];

/** The single kind of a field whose structure declares addressed positions. */
const arrayKinds: readonly SchemaTypeName[] = ['array'];

/** The single kind of a field whose structure declares properties. */
const objectKinds: readonly SchemaTypeName[] = ['object'];

/**
 * Read the kinds of a field that no selected declaration types, from its structure alone.
 * Literal values (`const`, `enum`) and unselected branches contribute no kind; a virtual group is unconstrained.
 * @param templates - Analyzed layouts of every route to the address
 * @returns `['array']` for declared items or positions, `['object']` for declared properties, otherwise every kind
 */
export const readStructuralTypes = (
  templates: readonly BlueprintNode[],
): readonly SchemaTypeName[] => {
  if (
    templates.some(
      (template) =>
        template.item !== undefined ||
        template.prefixItems !== undefined ||
        template.declarations.some(
          ({ schema }) =>
            typeof schema !== 'boolean' &&
            (schema.items !== undefined || schema.prefixItems !== undefined),
        ),
    )
  )
    return arrayKinds;
  if (
    templates.some(
      (template) =>
        template.kind !== 'virtual' &&
        (template.childEntries.length > 0 ||
          template.declarations.some(
            ({ schema }) =>
              typeof schema !== 'boolean' && isPlainObject(schema.properties),
          )),
    )
  )
    return objectKinds;
  return allKinds;
};
