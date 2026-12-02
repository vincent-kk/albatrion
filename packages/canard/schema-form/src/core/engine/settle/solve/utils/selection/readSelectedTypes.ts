import { isArray } from '@winglet/common-utils/filter';

import type {
  BlueprintNode,
  EffectiveSchema,
  SchemaTypeName,
} from '../../../../blueprint';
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
 * @param effective - Immutable selected schema and conflict result
 * @param fallback - Static kinds already used to choose a row without a kind-supplying declaration
 * @returns Selected types, or the static address types if none apply or they conflict
 */
export const readSelectedTypes = (
  templates: readonly BlueprintNode[],
  effective: EffectiveSchema,
  fallback?: readonly SchemaTypeName[],
): readonly SchemaTypeName[] => {
  if (fallback) return fallback;
  if (effective.hasTypeConflict || typeof effective.schema === 'boolean')
    return readStaticAddressTypes(templates, effective.hasTypeConflict);
  const { type, nullable } = effective.schema;
  if (type === undefined || type === 'virtual')
    return readStaticAddressTypes(templates);
  const types = (isArray(type) ? type : [type]).filter(
    (entry): entry is SchemaTypeName => kinds.some((kind) => kind === entry),
  );
  if (nullable === true && !types.includes('null')) types.push('null');
  return types;
};
