import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintNode, SchemaTypeName } from '../../../../blueprint';
import { unionAllowedTypes } from '../../../../utils/nodeIdentity/unionAllowedTypes';

/** The synthetic address of a virtual group keeps every accepted kind. */
const virtualKinds: readonly SchemaTypeName[] = [
  'object',
  'array',
  'string',
  'number',
  'integer',
  'boolean',
  'null',
];

/**
 * Read the type of an address independently of which declaration is selected.
 * @param templates - All structural routes to the address
 * @param hasTypeConflict - Prefer any fixed conjunction that determines the address
 * @returns Ordered static kinds supplied by the address's authored routes
 */
export function readStaticAddressTypes(
  templates: readonly BlueprintNode[],
  hasTypeConflict = false,
): readonly SchemaTypeName[] {
  if (templates[0]?.kind === 'virtual') return virtualKinds;
  if (hasTypeConflict) {
    const fixed = templates.find(
      ({ fixedTypes }) => fixedTypes?.length,
    )?.fixedTypes;
    if (fixed) return fixed;
  }
  let kinds: readonly SchemaTypeName[] | undefined;
  for (const { authoredTypes, schemaType, isNullable } of templates) {
    const types =
      authoredTypes ??
      (isArray(schemaType)
        ? schemaType
        : schemaType
          ? [schemaType]
          : EMPTY_ARRAY);
    const evidence: readonly SchemaTypeName[] =
      !authoredTypes && isNullable && !types.includes('null')
        ? [...types, 'null']
        : types;
    kinds = kinds ? unionAllowedTypes([kinds, evidence]) : evidence;
  }
  return kinds ?? EMPTY_ARRAY;
}
