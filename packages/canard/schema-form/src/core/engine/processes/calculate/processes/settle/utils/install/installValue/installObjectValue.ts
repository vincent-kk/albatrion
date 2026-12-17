import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { getOwnProperty } from '@winglet/common-utils/object';

import { EMPTY } from '../../../../../structures/state/constants/empty';
import { VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { relive } from '../../presence/relive';
import { hasExtras } from './hasExtras';
import { hasLiveChild } from './hasLiveChild';
import { setObjectSource } from '../setObjectSource';

/**
 * Install the declared and undeclared portions of an object write (MODEL 280).
 * @param state - The working state and operation journal.
 * @param id - The target object.
 * @param value - Its incoming source.
 * @param whole - Whether to unset omitted live portions.
 * @param expanded - Whether this write opened a reserved property region.
 */
export function installObjectValue(state: State, id: number, value: unknown, whole: boolean, expanded: boolean): void {
  const at = state.slot[id];
  const template = state.template[id];
  const localIndex = state.local[id];
  // The address slot takes the value as written; a non-object names none of the descendants (line 280).
  const record = isPlainObject(value) ? value : EMPTY;
  setObjectSource(state, id, value, hasExtras(state.extrasList[at], template.childByKey[localIndex]!, record));
  const instanceMap = state.instanceMap[id];
  for (const [name, list] of template.childByKey[localIndex]!) {
    if (state.kind[instanceMap[list[0]]] === VIRTUAL) continue;
    const supplied = getOwnProperty(record, name);
    if (supplied !== undefined || (state.graph.contractGates && hasOwnProperty(record, name)) || hasLiveChild(state, instanceMap, list))
      for (let listIndex = 0; listIndex < list.length; listIndex++) {
        const child = instanceMap[list[listIndex]];
        state.installValue[child](state, child, supplied, whole);
      }
  }
  if (expanded && state.live[id]) for (const child of template.children[localIndex]) relive(state, instanceMap[child]);
}
