import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import { EMPTY } from '../../../../../structures/state/constants/empty';
import type { ParkedValue } from '../../../../../structures/state/types/parkedValue';
import type { State } from '../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { setStored } from '../../../utils/cells/setStored';
import { holdRow } from '../../../utils/install/holdRow';
import { installArray } from '../../../utils/install/installValue/installArray';
import { keepOwnKeys } from '../../../utils/install/keepOwnKeys';
import { keepOwnRows } from '../../../utils/install/keepOwnRows';
import { keepWhole } from '../../../utils/install/keepWhole';
import { writeOwnKeys } from '../../../utils/install/writeOwnKeys';
import { joinHeld } from '../install/joinHeld';
import { isReservedInStep } from './isReservedInStep';
import { readRest } from './readRest';

/**
 * Let a container that appeared with its original or its default also take what a rule proposed there for names and rows
 * without a field. The fields that appear with it choose their own values. What does not show in it is no matter of what
 * it joins but of whether it goes on (`endBelowCutLists`).
 * @param state - The state after the values the field appeared with are protected, which does not cover what joins them;
 *   journals the sources.
 * @param id - A live field.
 * @param proposed - What the rule asked for at its address.
 */
export function joinProposal(
  state: State,
  id: number,
  { value: proposed }: ParkedValue,
): void {
  const source = state.stored[state.slot[id]];
  if (state.kind[id] === OBJECT && isPlainObject(source)) {
    const own = keepOwnKeys(state, id, proposed, isReservedInStep);
    const changes = Object.entries(isPlainObject(own) ? own : EMPTY).map(
      ([key, value]) =>
        [key, joinHeld(getOwnProperty(source, key), value)] as const,
    );
    if (changes.length > 0) writeOwnKeys(state, id, changes);
  }
  // Without a type a list shows an object whole.
  if (
    state.kind[id] === ARRAY &&
    isPlainObject(source) &&
    isPlainObject(proposed)
  ) {
    const rest = readRest(state, id, proposed);
    installArray(state, id, joinHeld(source, rest), 'entry');
    return keepWhole(state, id, false);
  }
  const list = isArray(source) ? findLayoutTwin(state, id, ARRAY) : -1;
  if (list < 0) {
    // A place that gives the list no rows leaves them all to the list.
    if (isArray(source) && isArray(proposed))
      setStored(state, state.slot[id], joinHeld(source, proposed));
    return;
  }
  for (const [index, row] of state.items[list]!.entries()) {
    if (isReservedInStep(state, row)) continue;
    const value = isArray(proposed) ? proposed[index] : undefined;
    holdRow(state, row, joinHeld(state.ownRows[state.slot[row]], value));
  }
  if (list !== id)
    keepOwnRows(state, list, (row) => state.ownRows[state.slot[row]]);
}
