import { isEmptyObject } from './isEmptyObject';
import { isRecord } from './isRecord';

/**
 * Tell whether an output is empty: `''` or an empty array or plain object, which `omitEmpty` leaves out of its
 * parent object (MODEL line 140).
 * @param v - A solved output value.
 */
export function isEmptyOutput(v: unknown): boolean {
  if (v === '') return true;
  if (v === null || typeof v !== 'object') return false;
  if (Array.isArray(v)) return v.length === 0;
  return isRecord(v) && isEmptyObject(v);
}
