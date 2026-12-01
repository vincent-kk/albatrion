import type { SchemaTypeName } from '../../../blueprint';
import { parseNumber } from './utils/number/parseNumber';

/**
 * Attempt one permitted scalar conversion.
 * @param value - Source before any conversion
 * @param kind - Target JSON kind
 * @returns The converted scalar, or the source if the table admits no conversion
 */
export const convert = <Value>(
  value: Value,
  kind: SchemaTypeName,
): Value | string | number | boolean => {
  switch (kind) {
    case 'number':
    case 'integer': {
      if (typeof value !== 'string') return value;
      return parseNumber(value) ?? value;
    }
    case 'string':
      return (typeof value === 'number' && Number.isFinite(value)) ||
        typeof value === 'boolean'
        ? String(value)
        : value;
    case 'boolean':
      if (value === 'true' || value === 1) return true;
      if (value === 'false' || value === 0) return false;
      return value;
    default:
      return value;
  }
};
