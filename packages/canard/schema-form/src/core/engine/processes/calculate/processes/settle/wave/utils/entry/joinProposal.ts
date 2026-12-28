import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { ParkedValue } from '../../../../../structures/state/types/parkedValue';
import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { holdRow } from '../../../utils/install/holdRow';
import { keepOwnKeys } from '../../../utils/install/keepOwnKeys';
import { storeHidden } from '../../../utils/install/storeHidden';
import { writeOwnKeys } from '../../../utils/install/writeOwnKeys';
import { listOpenRow } from '../../../utils/instances/listOpenRow';
import { joinHeld } from '../install/joinHeld';

/**
 * Let a container that appeared with its original or its default also take what a rule proposed there for names and rows
 * without a field. The fields of an object appear with it and choose their own values. The rows of a list appear a step
 * later: the list keeps its length, and its rows start from the proposal if the rule gave the list above as a whole,
 * which ended what they were to appear with.
 * @param state - The state after the values the field appeared with are protected, which does not cover what joins them;
 *   journals the sources.
 * @param id - A live field.
 * @param proposed - What the rule asked for at its address.
 */
export function joinProposal(
  state: State,
  id: number,
  { value: proposed, isReplacing }: ParkedValue,
): void {
  const source = state.stored[state.slot[id]];
  if (state.kind[id] === OBJECT && isPlainObject(source)) {
    const own = keepOwnKeys(state, id, proposed, isReservedName);
    if (!isPlainObject(own)) return;
    const changes = Object.keys(own).map(
      (key) => [key, joinHeld(getOwnProperty(source, key), own[key])] as const,
    );
    if (changes.length > 0) writeOwnKeys(state, id, changes);
  }
  if (state.kind[id] !== ARRAY || !isArray(source)) return;
  for (const [index, row] of state.items[id]!.entries()) {
    const value = isArray(proposed) ? proposed[index] : undefined;
    if (state.template[row].isUndeclared)
      holdRow(state, row, joinHeld(state.ownRows[state.slot[row]], value));
    else if (isReplacing) {
      storeHidden(state, row, value);
      listOpenRow(state, row);
    }
  }
}
