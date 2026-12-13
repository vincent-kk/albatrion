import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import { isEmptyObject } from './isEmptyObject';
import { isRecord } from './isRecord';

/**
 * Tell whether an output is empty: `''` or an empty array or plain object, which `omitEmpty` leaves out of its
 * parent object (MODEL line 140).
 * @param value - A solved output value.
 */
export function isEmptyOutput(value: unknown): boolean {
  if (value === EMPTY_STRING) return true;
  if (value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.length === 0;
  return isRecord(value) && isEmptyObject(value);
}
