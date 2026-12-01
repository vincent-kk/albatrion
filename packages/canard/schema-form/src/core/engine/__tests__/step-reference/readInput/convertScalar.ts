import type { Kind, Value } from '../types';

/** Complete decimal JSON number spelling. */
const jsonNumber = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/;

/**
 * Try the specified scalar conversion while preserving unsuccessful inputs.
 * @param value - Value requiring interpretation.
 * @param type - Destination kind.
 * @returns Converted value if the table admits the conversion.
 */
export function convertScalar(value: Value, type: Kind): Value {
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
      if (!Number.isSafeInteger(parsed) && !/[.eE]/.test(text)) return value;
      return parsed;
    }
    default:
      return value;
  }
}
