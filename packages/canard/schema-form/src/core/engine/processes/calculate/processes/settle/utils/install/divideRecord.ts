import { isPlainObject } from '@winglet/common-utils/filter';

import { VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { isReservedName } from '../../../../structures/state/utils/readings/isReservedName';
import { keepOwnKeys } from './keepOwnKeys';
import { setObjectSource } from './setObjectSource';
import { storeHidden } from './storeHidden';

/**
 * Divide a record that is still stored as it was loaded, now that the conditions around it are decided. A name no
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
  if (
    !state.graph.hasConditions ||
    !isPlainObject(source) ||
    state.ownRecords.has(source)
  )
    return;
  setObjectSource(
    state,
    id,
    keepOwnKeys(state, id, source, isReserved),
    true,
  );
  const map = state.instanceMap[id];
  for (const [name, [first]] of state.template[id].childByKey[
    state.local[id]
  ]!) {
    const child = map[first];
    if (
      source[name] === undefined ||
      state.kind[child] === VIRTUAL ||
      isReserved(state, child)
    )
      continue;
    storeHidden(state, child, undefined);
  }
}
