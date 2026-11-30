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
 * @param template - Analyzed field template whose selected declarations name no `type`
 * @returns `['array']` for declared items or positions, `['object']` for declared properties, otherwise every kind
 */
export const readStructuralTypes = (
  template: BlueprintNode,
): readonly SchemaTypeName[] => {
  if (template.kind === 'virtual') return allKinds;
  if (
    template.item !== undefined ||
    template.prefixItems !== undefined ||
    template.itemCandidates !== undefined
  )
    return arrayKinds;
  if (
    template.childEntries.length > 0 ||
    template.declarations.some(
      ({ schema }) => typeof schema !== 'boolean' && isPlainObject(schema.properties),
    )
  )
    return objectKinds;
  return allKinds;
};
