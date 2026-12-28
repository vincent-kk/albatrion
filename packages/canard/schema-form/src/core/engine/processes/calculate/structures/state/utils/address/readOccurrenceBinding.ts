import {
  READ_INPUT_CLIMB_STEPS_KEY,
  READ_INPUT_FROM_ROOT_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/graph/constants/admission';

import { ARRAY } from '../../../graph/constants/occurrenceKinds';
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
  { host, read, cellsByOrigin }: RecursiveRead,
): { target?: number; anchor: number } {
  let at = READ_INPUT_FROM_ROOT_KEY in read ? 0 : map[host];
  if (READ_INPUT_CLIMB_STEPS_KEY in read)
    for (let left = read.climbSteps; left > 0 && state.parent[at] >= 0; left--)
      at = state.parent[at];
  const cell = cellsByOrigin?.get(state.template[at])?.get(state.local[at]);
  if (cell !== undefined) {
    const target = state.instanceMap[at][cell];
    return { target, anchor: target };
  }
  for (const step of read.steps) {
    const child = readBoundChild(state, at, step);
    if (child === undefined) return { anchor: at };
    at = child;
  }
  return { target: at, anchor: at };
}

/** Read one existing child binding, including a reserved field. */
function readBoundChild(
  state: FormReading,
  at: number,
  step: string | number,
): number | undefined {
  if (state.kind[at] === ARRAY) return state.items[at]?.[Number(step)];
  const local = state.template[at].childByKey[state.local[at]]?.get(
    String(step),
  )?.[0];
  return local === undefined ? undefined : state.instanceMap[at][local];
}
