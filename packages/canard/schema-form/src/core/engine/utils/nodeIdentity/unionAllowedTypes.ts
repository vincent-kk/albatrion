import { map as mapArray } from '@winglet/common-utils/array';

import {
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NUMBER,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { TYPE_MASK } from './foldAllowedTypes';

/** A JSON kind accepted by the engine. */
type TypeName = keyof typeof TYPE_MASK;

/**
 * Union type restrictions in first-seen order, absorbing integer into number.
 * Returns a fresh copy at final length so the retained array has no spare capacity;
 * order and elements equal the computed list.
 * @param sets - Accepted sets in declaration order
 * @returns Ordered JSON type set preserving integer only without number
 */
export const unionAllowedTypes = (
  sets: readonly (readonly TypeName[])[],
): readonly TypeName[] => {
  const result: TypeName[] = [];
  for (const set of sets)
    for (const type of set) {
      if (type === SCHEMA_TYPE_INTEGER && result.includes(SCHEMA_TYPE_NUMBER)) continue;
      if (type === SCHEMA_TYPE_NUMBER && result.includes(SCHEMA_TYPE_INTEGER)) {
        result[result.indexOf(SCHEMA_TYPE_INTEGER)] = SCHEMA_TYPE_NUMBER;
        continue;
      }
      if (!result.includes(type)) result.push(type);
    }
  return mapArray(result, (type) => type);
};
