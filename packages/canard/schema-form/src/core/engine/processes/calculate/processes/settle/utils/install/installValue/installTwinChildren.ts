import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { getOwnProperty } from '@winglet/common-utils/object';

import type { State } from '../../../../../structures/state/types/state';
import { EMPTY } from '../../../../../structures/state/constants/empty';

/**
 * Install the named portions accessible to an object twin during a write to its leaf twin.
 * @param state - The mounted state and operation journal.
 * @param object - Its alternate object layout.
 * @param value - The supplied portion.
 * @param clearOmitted - Whether the supplied input replaces a live leaf's payload.
 */
export function installTwinChildren(state: State, object: number, value: unknown, clearOmitted: boolean): void {
  const graph = state.template[object];
  const instance = state.instanceMap[object];
  const record = isPlainObject(value) ? value : EMPTY;
  for (const [name, children] of graph.childByKey[state.local[object]]!) {
    if (!hasOwnProperty(record, name) && !clearOmitted) continue;
    const portion = getOwnProperty(record, name);
    for (const child of children) {
      const id = instance[child];
      state.installValue[id](state, id, portion, true);
    }
  }
}
