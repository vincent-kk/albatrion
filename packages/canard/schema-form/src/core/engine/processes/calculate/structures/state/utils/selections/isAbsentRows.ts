import type { AbsentRows } from '../../../contract/types/calculator';

/**
 * Narrow what an `ABSENT_ROWS` occurrence holds, which has nothing before its first decision.
 * @param value - The value of the occurrence, or the result of its formula.
 */
export function isAbsentRows(value: unknown): value is AbsentRows {
  return typeof value === 'object' && value !== null && 'tupleLength' in value;
}
