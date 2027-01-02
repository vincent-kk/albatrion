import type { Kind, Value } from '../types';

/** Complete decimal JSON number spelling. */
const jsonNumber = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/;

/**
 * Read a scalar which is not already a member of the selected kinds.
 * @param value - Raw source whose membership check failed.
 * @param types - Selected kinds in any order.
 * @returns The table's scalar reading or absence.
 */
export function convertScalar(value: Value, types: readonly Kind[]): Value {
  if (
    types.includes('string') &&
    (typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value)))
  )
    return String(value);
  if (types.includes('number') || types.includes('integer')) {
    if (typeof value === 'boolean') return Number(value);
    if (typeof value === 'string') {
      const number = readNumber(value);
      if (number !== undefined) return number;
    }
  }
  if (types.includes('boolean')) {
    if (value === 'true' || value === 1) return true;
    if (value === 'false' || value === 0) return false;
  }
  return undefined;
}

/**
 * Read the entire JSON number spelling.
 * @param value - Source text, which can include surrounding whitespace.
 * @returns A finite number when the spelling meets the precision rule.
 */
function readNumber(value: string): number | undefined {
  const text = value.trim();
  if (!jsonNumber.test(text)) return undefined;
  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return undefined;
  if (!Number.isSafeInteger(parsed) && !/[.eE]/.test(text)) return undefined;
  return parsed;
}
