import type { CompoundValuePages } from '../CompoundValuePages';

/**
 * Check whether a newly observed object can use the prior content coordinates.
 * @param value - Object being observed
 * @param before - Previous shape with the same number of own properties
 * @returns Whether every prior owned key remains present.
 */
export function hasSameCompoundKeys(value: object, before: CompoundValuePages): boolean {
  for (let ordinal = 0; ordinal < before.width; ordinal++) {
    const key = before.presence.read(ordinal);
    if (key === undefined || !Object.prototype.hasOwnProperty.call(value, key)) return false;
  }
  return true;
}
