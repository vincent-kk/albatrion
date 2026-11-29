import { isArray } from '@winglet/common-utils/filter';

import type {
  BlueprintNode,
  EffectiveSchema,
  SchemaTypeName,
} from '../../../../blueprint';
import { readTemplateTypes } from './readTemplateTypes';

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
 * @param template - Static type anchor for the field
 * @param effective - Immutable selected schema and conflict result
 * @returns Narrowed types, or the template's static type list on conflict
 */
export const readSelectedTypes = (
  template: BlueprintNode,
  effective: EffectiveSchema,
): readonly SchemaTypeName[] => {
  if (effective.hasTypeConflict || typeof effective.schema === 'boolean')
    return readTemplateTypes(template);
  const { type, nullable } = effective.schema;
  if (type === undefined || type === 'virtual')
    return readTemplateTypes(template);
  const types = (isArray(type) ? type : [type]).filter(
    (entry): entry is SchemaTypeName => kinds.some((kind) => kind === entry),
  );
  if (nullable === true && !types.includes('null')) types.push('null');
  return types;
};
