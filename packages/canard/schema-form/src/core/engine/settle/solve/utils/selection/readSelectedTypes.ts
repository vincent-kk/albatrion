import { isArray } from '@winglet/common-utils/filter';

import type {
  BlueprintNode,
  EffectiveSchema,
  SchemaTypeName,
} from '../../../../blueprint';
import type { BoundDeclaration } from '../../types/boundDeclaration';
import { readStaticAddressTypes } from './readStaticAddressTypes';

/** Valid serialized kinds, including null preserved separately by the runtime metadata. */
const kinds: readonly SchemaTypeName[] = [
  'object',
  'array',
  'string',
  'number',
  'integer',
  'boolean',
  'null',
];

/**
 * Read the accepted types serialized by the engine's effective-schema intersection.
 * @param templates - Every layout at the address, including inactive routes
 * @param declarations - All declarations that can reach the address
 * @param effective - Immutable selected schema and conflict result
 * @param hasTypeContribution - Whether the selection can give types, through a facet or a shape hint
 * @returns Selected types, or the static address types if none apply or they conflict
 */
export const readSelectedTypes = (
  templates: readonly BlueprintNode[],
  declarations: readonly BoundDeclaration[],
  effective: EffectiveSchema,
  hasTypeContribution: boolean,
): readonly SchemaTypeName[] => {
  if (
    effective.hasTypeConflict ||
    typeof effective.schema === 'boolean' ||
    !hasTypeContribution
  )
    return readStaticAddressTypes(templates, declarations);
  const { type, nullable } = effective.schema;
  if (type === undefined || type === 'virtual')
    return readStaticAddressTypes(templates, declarations);
  const types = (isArray(type) ? type : [type]).filter(
    (entry): entry is SchemaTypeName => kinds.some((kind) => kind === entry),
  );
  if (nullable === true && !types.includes('null')) types.push('null');
  return types;
};
