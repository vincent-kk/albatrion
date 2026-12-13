// Frozen for judge W from src/core/engine/behaviors/utils/parse/readAcceptedValue.ts at 544b08ba1.
import type { SchemaTypeName } from '@/schema-form/core/engine/blueprint';
import { convert } from './convert';
import { isMember } from './isMember';

/**
 * Read the field without changing its stored source.
 * @param source - Raw source supplied to the selected field
 * @param types - Selected kinds, including null only when allowed
 * @returns A member, the permitted scalar reading, or undefined
 */
export const readAcceptedValue = <Value>(
  source: Value,
  types: SchemaTypeName | readonly SchemaTypeName[],
): Value | string | number | boolean | undefined => {
  if (source === undefined) return undefined;
  if (typeof types === 'string') {
    if (isMember(source, types)) return source;
  } else {
    for (const kind of types) if (isMember(source, kind)) return source;
  }
  const converted = convert(source, types);
  return Object.is(source, converted) ? undefined : converted;
};
