import type { SchemaTypeName } from '../../../blueprint';
import { convert } from './convert';
import { isMember } from './isMember';

/**
 * Read the field without changing its stored source.
 * @param source - Raw source supplied to the selected field
 * @param types - Selected kinds, including null only when allowed
 * @returns A member, the sole distinct scalar conversion, or undefined
 */
export const readAcceptedValue = <Value>(
  source: Value,
  types: SchemaTypeName | readonly SchemaTypeName[],
): Value | string | number | boolean | undefined => {
  if (source === undefined) return undefined;
  if (typeof types === 'string') {
    if (isMember(source, types)) return source;
    const converted = convert(source, types);
    return isMember(converted, types) ? converted : undefined;
  }
  for (const kind of types) if (isMember(source, kind)) return source;

  let candidate: Value | string | number | boolean | undefined;
  for (const kind of types) {
    const converted = convert(source, kind);
    if (!isMember(converted, kind)) continue;
    if (candidate !== undefined && candidate !== converted) return undefined;
    candidate = converted;
  }
  return candidate;
};
