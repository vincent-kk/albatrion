import { isArray, isPlainObject } from '@winglet/common-utils/filter';

/**
 * Freeze plain containers, maps and sets supplied to a reaction in verification.
 * @param observation - Acyclic reaction view or boundary data.
 * @returns The same observation with all reachable data containers frozen.
 */
export function freezeObservation<T>(observation: T): T {
  if (observation instanceof Map || observation instanceof Set) {
    for (const value of observation.values()) freezeObservation(value);
    return Object.freeze(observation);
  }
  if (isArray(observation) || isPlainObject(observation)) {
    for (const value of Object.values(observation)) freezeObservation(value);
    return Object.freeze(observation);
  }
  return observation;
}
