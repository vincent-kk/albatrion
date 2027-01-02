import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import { CYCLIC } from '../../../../../structures/state/constants/cyclic';
import type { State } from '../../../../../structures/state/types/state';
import { isReadable } from '../../../../../structures/state/utils/readings/isReadable';
import { copyOnEntry } from '../../../../../structures/state/utils/values/copyOnEntry';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
import { divideWholeRecord } from '../../../utils/install/divideWholeRecord';
import { isShownName } from '../../../utils/install/isShownName';
import { keepOwnKeys } from '../../../utils/install/keepOwnKeys';
import { keepWhole } from '../../../utils/install/keepWhole';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { closeNames } from '../structure/closeNames';
import { findLostList } from '../structure/findLostList';
import { endKept } from './grantField/endKept';
import { endObject } from './grantField/endObject';
import { isBelowCutList } from './isBelowCutList';
import { isReservedInStep } from './isReservedInStep';
import { keepGivenNames } from './keepGivenNames';
import { keepHiddenPortions } from './keepHiddenPortions';
import { proposeRows } from './proposeRows';
import { readEntryDefault } from './readEntryDefault';
import { readRest } from './readRest';
import { reportCyclicDefault } from './reportCyclicDefault';
import { storeEntry } from './storeEntry';

/**
 * Choose the value one field appears with and store it: what the input wrote there, else the source the field kept, else
 * its default, else what a rule proposed. Only a field that appears in the first step of the input takes what the input
 * wrote; for a later one that value was an undeclared key of its object. A default the field cannot read counts as none
 * and is only noted. An object then holds only its own keys.
 * @param state - The state after a layout step; journals the source and marks a default as such.
 * @param id - A live field that appears; its parent already has its value.
 * @param isInput - Whether the step is the first one of the caller's input.
 * @returns Whether the field has a claim to its value: false for one that only a rule proposed.
 */
export function grantField(
  state: State,
  id: number,
  isInput: boolean,
): boolean {
  const slot = state.slot[id];
  const isObject = state.kind[id] === OBJECT;
  const written = state.work.parkedValues.get(slot);
  state.work.parkedValues.delete(slot);
  let kept = state.stored[slot];
  const isReceived = !isPlainObject(kept);
  const isArriving =
    isInput && isReceived && isObject && isPlainObject(written?.value);
  let value = isInput && written ? written.value : kept;
  let isClaimed = true;
  if (isInput && written && isObject && !isArriving)
    value = keepOwnKeys(state, id, value, isShownName);
  if (!isReadable(state, id, value)) {
    // A row without a value takes no default, which would bring the row back.
    const isLost = state.work.overlongLists.size > 0 && findLostList(state, id) >= 0;
    const offered =
      isLost || hasEntered(state, id) ? undefined : readEntryDefault(state, id);
    // A default that contains itself is no value.
    const isCyclic = copyOnEntry(offered, []) === CYCLIC;
    if (isCyclic) reportCyclicDefault(state, id);
    const fallback = isCyclic ? undefined : offered;
    if (isReadable(state, id, fallback)) {
      value = fallback;
      endKept(state, id, kept, fallback);
      journalWrite(state, 'markedAt', id);
      state.markedAt[id] = state.operation;
    } else {
      const isCut =
        !isInput &&
        (state.work.cutContainers.holds(state, state.parent[id]) ||
          isBelowCutList(state, id));
      if (written)
        value = isInput
          ? written.value
          : isObject
            ? keepOwnKeys(state, id, written.value, isReservedInStep)
            : readRest(state, id, written.value);
      else if (isCut) value = undefined;
      // A part that a rule wrote goes into what the address keeps.
      if (!isInput && (isCut || (written && !written.isPartial)))
        endKept(state, id, kept, isCut ? undefined : written?.value);
      // An object that a rule gave anew has no part in the one the address kept.
      if (
        isPlainObject(written?.value) &&
        state.work.freshObjects?.has(written.value)
      )
        kept = undefined;
      isClaimed = isInput || !written;
      // A row can hold the refused value already, as a part of the default of its list. It is a misfit then.
      if (fallback !== undefined && !isDeepSame(value, fallback))
        state.work.refusedDefaults.set(id, fallback);
    }
  }
  storeEntry(state, id, value, isArriving && value === written?.value);
  if (!isClaimed && isArray(value)) proposeRows(state, id, value);
  // What a rule gave is divided already, by the declarations of the wave's start (`readRest`).
  if (written && !isObject) keepWhole(state, id, isReceived && isClaimed);
  // What the input wrote ends the object that the address kept, also where a default takes its place or a field of another kind shows it.
  if (isInput && written && !isReceived && !written.isPartial && !isPlainObject(written.value))
    endObject(state, id);
  if (!isObject) {
    if (state.selectionAt[id] && !isPlainObject(value)) closeNames(state, id);
    if (written && !isClaimed) keepGivenNames(state, id, written, kept);
    return isClaimed;
  }
  divideWholeRecord(state, id);
  if (!isClaimed) keepHiddenPortions(state, id, kept, value);
  return isClaimed;
}
/** Tell whether a field had its entrance before it shows, because the value closed its place then. */
function hasEntered(state: State, id: number): boolean {
  const { closedNames, closedRows } = state.work;
  const slot = state.slot[id];
  const rows = closedRows.get(state.parent[id]);
  return (
    closedNames.has(slot) || (rows !== undefined && state.pos[slot] < rows)
  );
}
