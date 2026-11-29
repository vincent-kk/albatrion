import type { Kind, Value } from './types';

/** Complete decimal JSON number spelling. */
const jsonNumber = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/;

/**
 * Interpret a raw source with the engine's type-list conversion table.
 * @param value - Raw source retained independently of narrowing.
 * @param types - Current ordered type list.
 * @returns An allowed native value, the unique allowed conversion, or the original input.
 */
export function readInput(value: Value, types: readonly Kind[]): Value {
  if (
    value === undefined ||
    value === null ||
    types.some((type) => member(value, type))
  )
    return value;
  const converted = types
    .map((type) => convert(value, type))
    .filter((candidate, index) => member(candidate, types[index]));
  return converted.length > 0 &&
    converted.every((candidate) => candidate === converted[0])
    ? converted[0]
    : value;
}

/**
 * Check kind membership without conversion.
 * @param value - Raw input or one candidate conversion.
 * @param type - Allowed kind being checked.
 * @returns Whether the input belongs to that kind.
 */
function member(value: Value, type: Kind): boolean {
  switch (type) {
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value);
    case 'object':
      return (
        value !== null && typeof value === 'object' && !Array.isArray(value)
      );
    case 'array':
      return Array.isArray(value);
    case 'null':
      return value === null;
    default:
      return typeof value === type;
  }
}

/**
 * Try the specified scalar conversion while preserving unsuccessful inputs.
 * @param value - Value requiring interpretation.
 * @param type - Destination kind.
 * @returns Converted value if the table admits the conversion.
 */
function convert(value: Value, type: Kind): Value {
  switch (type) {
    case 'string':
      return typeof value === 'boolean' ||
        (typeof value === 'number' && Number.isFinite(value))
        ? String(value)
        : value;
    case 'boolean':
      if (value === 'true' || value === 1) return true;
      if (value === 'false' || value === 0) return false;
      return value;
    case 'number':
    case 'integer': {
      if (typeof value !== 'string') return value;
      const text = value.trim();
      if (!jsonNumber.test(text)) return value;
      const parsed = Number(text);
      if (!Number.isFinite(parsed)) return value;
      if (
        !Number.isSafeInteger(parsed) &&
        (type === 'integer' || !/[.eE]/.test(text))
      )
        return value;
      return parsed;
    }
    default:
      return value;
  }
}
