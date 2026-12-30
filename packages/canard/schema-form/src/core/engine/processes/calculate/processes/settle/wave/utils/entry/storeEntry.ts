import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { isSameValueZero } from '@winglet/common-utils/lib';
import { removeUndefined } from '@winglet/common-utils/object';

import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { State } from '../../../../../structures/state/types/state';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { setStored } from '../../../utils/cells/setStored';
import { createContainers } from '../../../utils/install/createContainers';
import { installArray } from '../../../utils/install/installValue/installArray';
import { installRows } from '../../../utils/install/installValue/installRows';
import { keepContents } from '../../../utils/install/keepContents';
import { receiveObject } from '../../../utils/install/receiveObject';
import { setObjectSource } from '../../../utils/install/setObjectSource';
import { prepareInitialRoute } from '../../../utils/instances/prepareInitialRoute';

/**
 * Store the value a field appears with and let the field read it. A child that takes a value inside an object without
 * one gives the object a value too. An object stores its own record only, because its children choose their values
 * themselves; an array brings its rows, which appear in the next layout step.
 * @param state - The state; journals the source and the reading.
 * @param id - A live field that appears.
 * @param value - The chosen source, possibly the stored one.
 * @param isArriving - Whether the value is an object the input brings to an address that held nothing.
 */
export function storeEntry(
  state: State,
  id: number,
  value: unknown,
  isArriving = false,
): void {
  const slot = state.slot[id];
  const isKept = isSameValueZero(state.stored[slot], value);
  if (!isKept) installRows(state, id, value);
  if (value !== undefined) {
    endReplacedRows(state, id);
    createContainers(state, id);
  }
  if (state.kind[id] === LEAF) {
    if (!isKept)
      setStored(
        state,
        slot,
        removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS),
      );
    return setLeaf(
      state,
      id,
      state.readAccepted[id](state, id, state.stored[slot]),
    );
  }
  if (isKept) return keepContents(state, id);
  if (state.template[id].sourceRoutes?.get(state.local[id])?.isMixed)
    prepareInitialRoute(state, id, value);
  if (isArriving && isPlainObject(value))
    return receiveObject(state, id, value);
  if (state.kind[id] === OBJECT) setObjectSource(state, id, value);
  if (state.kind[id] === ARRAY) installArray(state, id, value, 'entry');
}

/**
 * End the rows of a list in whose place the value of a child is about to put an object. The rows would come back with the list, while
 * the list itself is gone.
 */
function endReplacedRows(state: State, id: number): void {
  for (
    let up = state.parent[id];
    up >= 0 && state.kind[up] === OBJECT;
    up = state.parent[up]
  ) {
    const source = state.stored[state.slot[up]];
    if (isPlainObject(source)) return;
    if (isArray(source)) installRows(state, up, undefined);
  }
}
