import type { Value } from './types';

/**
 * Recognize the object case of a JSON value.
 * @param value - Candidate input or expression result.
 * @returns Whether the value can be inspected by object key.
 */
export function isRecord(value: Value): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
