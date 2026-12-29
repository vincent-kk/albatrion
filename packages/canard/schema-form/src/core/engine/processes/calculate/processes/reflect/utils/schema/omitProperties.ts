import { SCHEMA_KEYWORD_PROPERTIES } from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { EffectiveSchema } from '../../../../../../structures/blueprint';

/** Each schema without its fields, so that one merge gives one object. */
const omitted = new WeakMap<EffectiveSchema, EffectiveSchema>();

/** An empty `properties` tells that the object declares no field, which no field can tell. */
const namesFields = ({ properties }: Readonly<Record<string, unknown>>): boolean =>
  typeof properties === 'object' &&
  properties !== null &&
  Object.keys(properties).length > 0;

/**
 * Leave out what the declarations of an object write about its fields, which the fields that are there tell themselves.
 * @param effective - The merged settings of the object.
 * @returns The settings of the object alone.
 */
export function omitProperties(effective: EffectiveSchema): EffectiveSchema {
  const { schema } = effective;
  if (typeof schema !== 'object' || !namesFields(schema)) return effective;
  const held = omitted.get(effective);
  if (held) return held;
  const { [SCHEMA_KEYWORD_PROPERTIES]: _properties, ...own } = schema;
  const settings: EffectiveSchema = Object.freeze({
    ...effective,
    schema: Object.freeze(own),
  });
  omitted.set(effective, settings);
  return settings;
}
