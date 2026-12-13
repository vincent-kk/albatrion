// Frozen for judge W from src/core/engine/behaviors/utils/parse/isMember.ts at 544b08ba1.
import { isArray } from '@winglet/common-utils/filter';

import type { SchemaTypeName } from '@/schema-form/core/engine/blueprint';

/**
 * Test membership without coercing the input.
 * @param value - Source or scalar conversion to check
 * @param kind - One selected JSON kind
 * @returns Whether the input belongs to that kind, with finite numbers also admitted as integers
 */
export const isMember = (
  value: unknown,
  kind: SchemaTypeName,
): boolean => {
  switch (kind) {
    case 'string':
      return typeof value === 'string';
    case 'number':
    case 'integer':
      return typeof value === 'number' && Number.isFinite(value);
    case 'null':
      return value === null;
    case 'boolean':
      return typeof value === 'boolean';
    case 'object':
    case 'array':
      try {
        const array = isArray(value);
        return kind === 'array'
          ? array
          : value !== null && typeof value === 'object' && !array;
      } catch {
        return false;
      }
  }
};
