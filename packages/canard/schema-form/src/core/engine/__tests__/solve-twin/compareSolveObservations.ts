import { isSameModelValue } from './isSameModelValue';
import type { ObservedFact } from './readSolveObservation';

/** Marks a fact one Solve observes and the other does not. */
export const ABSENT: unique symbol = Symbol('absent');

/** One fact whose value differs between the kept and the cold Solve. */
export interface FactDifference {
  readonly pointer: string;
  readonly fact: string;
  readonly kept: unknown;
  readonly cold: unknown;
}

/**
 * List every fact whose value differs, in the kept Solve's order, then the facts only the cold one has.
 * @param kept - Observation of the Solve as the engine ran it
 * @param cold - Observation of the same input solved with nothing kept
 * @returns The differences; a fact absent on one side carries `ABSENT` there
 */
export function compareSolveObservations(
  kept: ReadonlyMap<string, ObservedFact>,
  cold: ReadonlyMap<string, ObservedFact>,
): FactDifference[] {
  const differences: FactDifference[] = [];
  for (const [key, left] of kept) {
    const right = cold.get(key);
    if (!right)
      differences.push({ pointer: left.pointer, fact: left.fact, kept: left.value, cold: ABSENT });
    else if (!isSameModelValue(left.value, right.value))
      differences.push({ pointer: left.pointer, fact: left.fact, kept: left.value, cold: right.value });
  }
  for (const [key, right] of cold)
    if (!kept.has(key))
      differences.push({ pointer: right.pointer, fact: right.fact, kept: ABSENT, cold: right.value });
  return differences;
}
