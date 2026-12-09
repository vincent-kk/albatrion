// Frozen from 5d8267fd8 for the independent Solve oracle.
import { map as mapArray } from '@winglet/common-utils/array';
import { isArray } from '@winglet/common-utils/filter';

import type {
  BlueprintNode,
  EffectiveSchema,
  SchemaTypeName,
} from '../../../../../../../blueprint/index';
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
 * Returns a fresh copy at final length so the retained array has no spare capacity;
 * order and elements equal the computed list.
 * @param templates - Every layout at the address, including inactive routes
 * @param effective - Immutable selected schema and conflict result
 * @param rowTypes - First selected kinds on conflict, or static kinds when none supply a kind
 * @returns Kinds used for both source interpretation and publication
 */
export const readSelectedTypes = (
  templates: readonly BlueprintNode[],
  effective: EffectiveSchema,
  rowTypes?: readonly SchemaTypeName[],
): readonly SchemaTypeName[] => {
  if (rowTypes) return rowTypes;
  if (typeof effective.schema === 'boolean')
    return readStaticAddressTypes(templates);
  const { type, nullable } = effective.schema;
  if (type === undefined || type === 'virtual')
    return readStaticAddressTypes(templates);
  const types = (isArray(type) ? type : [type]).filter(
    (entry): entry is SchemaTypeName => kinds.some((kind) => kind === entry),
  );
  if (nullable === true && !types.includes('null')) types.push('null');
  return mapArray(types, (type) => type);
};
