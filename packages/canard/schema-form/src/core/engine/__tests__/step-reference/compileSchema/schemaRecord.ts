import { OutsideReferenceError } from '../OutsideReferenceError';
import { isRecord } from '../isRecord';
import type { Schema, Value } from '../types';

/**
 * Validate a schema container before inspecting it.
 * @param value - Authored input.
 * @param keyword - Position reported when input is malformed.
 * @returns Inspectable object or the unrestricted true schema.
 */
export function schemaRecord(value: Value, keyword: string): Schema {
  if (value === true) return {};
  if (!isRecord(value)) throw new OutsideReferenceError(keyword);
  return value;
}
