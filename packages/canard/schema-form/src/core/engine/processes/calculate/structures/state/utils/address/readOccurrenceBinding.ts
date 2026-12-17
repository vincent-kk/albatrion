import {
  READ_INPUT_CLIMB_STEPS_KEY,
  READ_INPUT_FROM_ROOT_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/graph/constants/admission';

import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { Form } from '../../types/form';
import type { RecursiveRead } from '../../../graph/types/recursiveRead';

/**
 * Resolve an authored read against the occurring host and nearest existing supplier (MODEL 82, 212).
 * @param form - The working layout.
 * @param map - The reader's instance map.
 * @param binding - Its authored argument.
 * @returns The addressed occurrence or absence, and the occurrence to watch for its arrival.
 */
export function readOccurrenceBinding(form: Form, map: readonly number[], { host, read }: RecursiveRead): { target?: number; anchor: number } {
  let at = READ_INPUT_FROM_ROOT_KEY in read ? 0 : map[host];
  if (READ_INPUT_CLIMB_STEPS_KEY in read)
    for (let left = read.climbSteps; left > 0 && form.parent[at] >= 0; left--) at = form.parent[at];
  for (const step of read.steps) {
    const child = readBoundChild(form, at, step);
    if (child === undefined) return { anchor: at };
    at = child;
  }
  return { target: at, anchor: at };
}

/** Read one existing child binding, including a reserved field. */
function readBoundChild(form: Form, at: number, step: string | number): number | undefined {
  if (form.kind[at] === ARRAY) return form.items[at]?.[Number(step)];
  const local = form.template[at].childByKey[form.local[at]]?.get(String(step))?.[0];
  return local === undefined ? undefined : form.instanceMap[at][local];
}
