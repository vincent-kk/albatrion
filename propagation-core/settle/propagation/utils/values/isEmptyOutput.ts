import { isEmptyObject } from './isEmptyObject';

/**
 * Tell whether an output is empty: `''` or an empty array or plain object, which `omitEmpty` leaves out of its
 * parent object (MODEL line 140).
 * @param v - A solved output value.
 */
export function isEmptyOutput(v: unknown): boolean {
  if (v === '') return true;
  if (v === null || typeof v !== 'object') return false;
  if (Array.isArray(v)) return v.length === 0;
  const proto = Object.getPrototypeOf(v);
  return (proto === Object.prototype || proto === null) && isEmptyObject(v);
}
