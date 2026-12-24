import { isEmptyObject, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import { EMPTY } from '../../../../../structures/state/constants/empty';
import type { State } from '../../../../../structures/state/types/state';
import type { Writer } from '../../../../../structures/state/types/writer';
import { findLiveChild } from '../../../../../structures/state/utils/address/findLiveChild';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { clearHiddenChildren } from '../clearHiddenChildren';
import { isShownName } from '../isShownName';
import { keepOwnKeys } from '../keepOwnKeys';
import { noteReceived } from '../noteReceived';
import { parkValue } from '../parkValue';
import { setObjectSource } from '../setObjectSource';

/**
 * Install the portions of an object write. A live child takes its portion, also an absent one. A caller's value for a
 * hidden child stays with the object like any undeclared key, and is parked for the case that the child appears now. An
 * object that arrives where none was is divided after the layout step (`noteReceived`). A value that is no object takes
 * the originals of hidden children with it.
 * @param state - The working state and operation journal.
 * @param id - The live target object.
 * @param value - Its incoming source.
 * @param writer - Who installs it.
 */
export function installObjectValue(
  state: State,
  id: number,
  value: unknown,
  writer: Writer,
): void {
  const at = state.slot[id];
  const declared = state.template[id].childByKey[state.local[id]]!;
  const isRecord = isPlainObject(value);
  const isReceived = isRecord && !isPlainObject(state.stored[at]);
  const own = keepOwnKeys(
    state,
    id,
    value,
    writer === 'input' ? isShownName : isReservedName,
  );
  const record = isRecord ? value : EMPTY;
  setObjectSource(
    state,
    id,
    own,
    state.extrasList[at] !== null ||
      (isPlainObject(own) && !isEmptyObject(own)),
  );
  if (isReceived) noteReceived(state, id, Object.keys(value));
  if (!isRecord) clearHiddenChildren(state, id);
  const map = state.instanceMap[id];
  for (const [name, list] of declared) {
    const first = map[list[0]];
    if (state.kind[first] === VIRTUAL) continue;
    const live = findLiveChild(state, id, name);
    const portion = getOwnProperty(record, name);
    if (live >= 0) state.installValue[live](state, live, portion, writer);
    else if (isRecord) parkValue(state, first, portion);
  }
}
