import type { Optional } from '@aileron/declare';

import type { BlueprintSchemaType } from '../../../../blueprint';
import type { FieldReading } from '../../../types/solvedState';

/**
 * Read a field's effective JSON types from its published reading.
 * @param reading - Published reading of a live field
 * @returns The single type name when the effective schema states its type as that one string,
 *   a copy of the reading's type list otherwise (rule B1: a warning holds no solved container), or undefined
 *   when the field has no JSON type (a virtual group)
 */
export const readEffectiveType = (
  reading: FieldReading,
): Optional<BlueprintSchemaType> => {
  const { types, context } = reading;
  if (!types.length) return undefined;
  const { jsonSchema } = context;
  return typeof jsonSchema === 'object' && jsonSchema.type === types[0]
    ? types[0]
    : [...types];
};
