import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { isReservedName } from '../../../../structures/state/utils/readings/isReservedName';
import { markChanged } from '../cells/markChanged';
import { keepOwnKeys } from './keepOwnKeys';
import { setObjectSource } from './setObjectSource';
import { storeHidden } from './storeHidden';

/**
 * Divide a record that came to its address as a whole, now that the conditions around it are decided. A name no
 * applied declaration offers stays with the object, and the field that could read it there keeps nothing.
 * @param state - The state; journals the record and the cleared sources.
 * @param id - An object.
 * @param isReserved - Tells whether a name belongs to its field.
 */
export function divideRecord(
  state: State,
  id: number,
  isReserved: (state: State, child: number) => boolean = isReservedName,
): void {
  const source = state.stored[state.slot[id]];
  if (!isPlainObject(source)) return;
  const wasWhole = !state.ownRecords.has(source);
  setObjectSource(state, id, keepOwnKeys(state, id, source, isReserved));
  // The output showed every name while the record was whole, and a field that cannot read its portion changes nothing.
  if (wasWhole && state.live[id]) markChanged(state, id);
  const map = state.contentMap[id];
  for (const [name, [first]] of state.contentTemplate[id].childByKey[
    state.contentLocal[id]
  ]!) {
    const child = map[first];
    if (
      getOwnProperty(source, name) === undefined ||
      state.kind[child] === VIRTUAL ||
      isReserved(state, child)
    )
      continue;
    storeHidden(state, child, undefined);
  }
}
