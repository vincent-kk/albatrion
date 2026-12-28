import {
  READ_INPUT_CLIMB_STEPS_KEY,
  READ_INPUT_FROM_ROOT_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/graph/constants/admission';

import type { RecursiveRead } from '../../../graph/types/recursiveRead';
import type { FormReading } from '../../types/formReading';

/**
 * Resolve an authored read against the occurring host and nearest existing supplier.
 * @param state - The working layout.
 * @param map - The reader's instance map.
 * @param binding - Its authored argument.
 * @returns The addressed occurrence or absence, and the occurrence to watch for its arrival.
 */
export function readOccurrenceBinding(
  state: FormReading,
  map: readonly number[],
  { host, read, cellsByOrigin, absent }: RecursiveRead,
): { target?: number; anchor: number } {
  let at = READ_INPUT_FROM_ROOT_KEY in read ? 0 : map[host];
  if (READ_INPUT_CLIMB_STEPS_KEY in read)
    for (let left = read.climbSteps; left > 0; left--) {
      at = state.parent[at];
      if (at < 0) return { anchor: map[absent] };
    }
  const cell = cellsByOrigin
    ?.get(state.contentTemplate[at])
    ?.get(state.contentLocal[at]);
  if (cell !== undefined) {
    const target = state.contentMap[at][cell];
    return { target, anchor: target };
  }
  for (const step of read.steps) {
    const child = readBoundChild(state, at, step);
    if (child === undefined) return { anchor: at };
    at = child;
  }
  return { target: at, anchor: at };
}

/** Direct bindings follow declared names only. A descent through a list always has a cell. */
function readBoundChild(
  state: FormReading,
  at: number,
  step: string | number,
): number | undefined {
  const local = state.contentTemplate[at].childByKey[
    state.contentLocal[at]
  ]?.get(String(step))?.[0];
  return local === undefined ? undefined : state.contentMap[at][local];
}
