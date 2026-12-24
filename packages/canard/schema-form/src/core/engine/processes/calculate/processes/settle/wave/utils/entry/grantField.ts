import { isPlainObject } from '@winglet/common-utils/filter';

import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import { CYCLIC } from '../../../../../structures/state/constants/cyclic';
import type { State } from '../../../../../structures/state/types/state';
import { hasNullContainerSource } from '../../../../../structures/state/utils/readings/hasNullContainerSource';
import { copyOnEntry } from '../../../../../structures/state/utils/values/copyOnEntry';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
import { clearHiddenChildren } from '../../../utils/install/clearHiddenChildren';
import { divideRecord } from '../../../utils/install/divideRecord';
import { isShownName } from '../../../utils/install/isShownName';
import { keepOwnKeys } from '../../../utils/install/keepOwnKeys';
import { keepWhole } from '../../../utils/install/keepWhole';
import { noteReceived } from '../../../utils/install/noteReceived';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { divideReceived } from './divideReceived';
import { isReadable } from './isReadable';
import { parkPortions } from './parkPortions';
import { readEntryDefault } from './readEntryDefault';
import { storeEntry } from './storeEntry';

/**
 * Choose the value one field appears with and store it: what the input wrote there, else the source the field kept, else
 * its default, else what a rule proposed. Only a field that appears in the first step of the input takes what the input
 * wrote; for a later one that value was an undeclared key of its object. A default the field cannot read counts as none
 * and is only noted. An object then holds only its own keys. A field
 * that appears while its parent turns to null takes nothing and leaves with the next step.
 * @param state - The state after a layout step; journals the source and marks a default as such.
 * @param id - A live field that appears; its parent already has its value.
 * @param isInput - Whether the step is the first one of the caller's input.
 */
export function grantField(state: State, id: number, isInput: boolean): void {
  if (hasNullContainerSource(state, state.parent[id])) return;
  const slot = state.slot[id];
  const isObject = state.kind[id] === OBJECT;
  const written = state.work.parked.get(slot);
  state.work.parked.delete(slot);
  if (written && isObject) parkPortions(state, id, written);
  let value = state.stored[slot];
  const isReceived = !isPlainObject(value);
  if (isInput && written) {
    value = isObject
      ? keepOwnKeys(state, id, written.value, isShownName)
      : written.value;
    if (isObject && isReceived && isPlainObject(value))
      noteReceived(state, id, Object.keys(value));
  }
  if (!isReadable(state, id, value)) {
    const offered = readEntryDefault(state, id);
    // A default that contains itself is no value.
    const isCyclic = copyOnEntry(offered, []) === CYCLIC;
    const fallback = isCyclic ? undefined : offered;
    if (isReadable(state, id, fallback)) {
      value = fallback;
      journalWrite(state, state.markedAt, id, state.markedAt[id]);
      state.markedAt[id] = state.operation;
    } else {
      if (written) value = written.value;
      // A row can hold the refused value already, as a part of the default of its list. It is a misfit then.
      if (fallback !== undefined && !isDeepSame(value, fallback))
        state.work.refusedDefaults.set(id, fallback);
    }
  }
  storeEntry(state, id, value);
  if (written && !isObject) keepWhole(state, id, isReceived);
  divideReceived(state);
  if (!isObject) return;
  if (isInput && written && !written.isPartial && !isPlainObject(value))
    clearHiddenChildren(state, id);
  divideRecord(state, id);
}
