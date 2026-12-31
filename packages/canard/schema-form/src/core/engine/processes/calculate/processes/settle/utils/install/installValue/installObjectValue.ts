import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { VIRTUAL } from '../../../../../structures/graph/constants/occurrenceKinds';
import { EMPTY } from '../../../../../structures/state/constants/empty';
import type { ParkedValue } from '../../../../../structures/state/types/parkedValue';
import type { State } from '../../../../../structures/state/types/state';
import type { Writer } from '../../../../../structures/state/types/writer';
import { findLiveChild } from '../../../../../structures/state/utils/address/findLiveChild';
import { clearHiddenChildren } from '../clearHiddenChildren';
import { divideProposal } from '../divideProposal';
import { isShownName } from '../isShownName';
import { keepOwnKeys } from '../keepOwnKeys';
import { parkValue } from '../parkValue';
import { receiveObject } from '../receiveObject';
import { setObjectSource } from '../setObjectSource';
import { wasFieldName } from '../wasFieldName';

/** What an object gives a name that it says nothing of. */
const ABSENT_PORTION: ParkedValue = { value: undefined, isPartial: false };

/**
 * Install the portions of an object write. A live child takes its portion, also an absent one. A caller's value for a
 * hidden child stays with the object like any undeclared key, and is parked for the case that the child appears now. An
 * object that arrives where none was is stored as a whole (`receiveObject`). A value that is no object takes the
 * originals of hidden children with it. What a rule gives a name that no field takes stays with the object.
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
  const declared = state.contentTemplate[id].childByKey[state.contentLocal[id]]!;
  const isRecord = isPlainObject(value);
  // A rule proposes to the form a wave already shows, and what its hidden fields keep stands until the step has granted
  // the fields that appear (`settleCuts`).
  const isRule = writer === 'rule';
  const isReceived =
    !isRule && isRecord && !isPlainObject(state.stored[at]);
  const belongsToField = writer === 'input' ? isShownName : wasFieldName;
  const record = isRecord ? value : EMPTY;
  if (isReceived) receiveObject(state, id, value, belongsToField);
  else
    setObjectSource(
      state,
      id,
      isRule
        ? divideProposal(state, id, value)
        : keepOwnKeys(state, id, value, belongsToField),
    );
  // Only an input is first read through the place it reaches.
  const isInput = isReceived && writer === 'input';
  if (isInput) state.work.arrivals.set(id, id);
  if (!isRecord && !isRule) clearHiddenChildren(state, id);
  const map = state.contentMap[id];
  for (const [name, list] of declared) {
    const first = map[list[0]];
    if (state.kind[first] === VIRTUAL) continue;
    const live = findLiveChild(state, id, name);
    const portion = getOwnProperty(record, name);
    if (live >= 0) state.installValue[live](state, live, portion, writer);
    else if (
      isRecord &&
      !isInput &&
      (!isRule || belongsToField(state, first))
    )
      parkValue(state, first, portion, writer);
    // The name was a key of the object as the wave started, so the object gives a field that appears there nothing.
    else if (isRecord && isRule)
      state.work.parkedValues.set(state.slot[first], ABSENT_PORTION);
  }
}
