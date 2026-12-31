import { isArray } from '@winglet/common-utils/filter';

import { K_NULL } from '../../../../../structures/contract/utils/kinds/kindBits';
import type { ReadDecision } from '../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { matchesContainerKind } from '../../../../../structures/state/utils/readings/matchesContainerKind';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { divideRecord } from '../../../utils/install/divideRecord';
import { keepOwnRows } from '../../../utils/install/keepOwnRows';
import { placePortion } from '../../../utils/install/placePortion';
import { givesContents } from '../../../utils/selections/givesContents';

/**
 * Divide a loaded value by the declarations that apply. A value whose field shows another type now is all its own: nothing
 * below it belongs to a field, and the rows of a list are the list's own. Where one of the declarations gives the value rows or
 * names without a type of its own, the type of another one only hides them, and they belong to their fields. A place without a
 * field that shows has no type, so the names its declarations offer divide it. Declarations without a type in common, or with
 * null alone, all apply, so each has its fields below the value, though none shows. What was written where no
 * declaration offers a place belongs to the object or the list above, which is divided as well. A value the field took a
 * default instead of is gone, and the default has its fields already.
 * @param state - The state; journals the record and the cleared sources.
 * @param id - An object or a list the input brought.
 * @param read - Reads the conditions that offer a place or a name.
 * @param isLeaving - Whether the open step takes the place away, whose field still counts as live.
 */
export function divideLoaded(
  state: State,
  id: number,
  read: ReadDecision,
  isLeaving = false,
): void {
  const source = state.stored[state.slot[id]];
  if (!matchesContainerKind(state.kind[id], source)) return;
  const facts = readSelection(state, id);
  const live = findLiveTwin(state, id);
  const isHidden = live >= 0 && live !== id;
  const hasSharedType = facts !== undefined && (facts.accept & ~K_NULL) !== 0;
  if (
    !isLeaving &&
    isHidden &&
    hasSharedType &&
    !givesContents(facts, state.kind[id])
  )
    // A name that showed as the input arrived has its portion and is not in the record, so its field stays as it is.
    return isArray(source)
      ? placePortion(state, id, { kind: 'whole', value: source })
      : divideRecord(state, id, () => false);
  divideRecord(state, id, (_, child) => isReservedName(state, child, read));
  // What a list has itself is settled only after the step (`holdOwnPlace`), so the same conditions tell it here.
  if (isHidden && isArray(source))
    keepOwnRows(state, id, (row, index) =>
      isReservedName(state, row, read) ? undefined : source[index],
    );
}
