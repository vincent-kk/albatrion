import { isPlainObject } from '@winglet/common-utils/filter';

import { K_NULL } from '../../../../../structures/contract/utils/kinds/kindBits';
import type { ReadDecision } from '../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { matchesContainerKind } from '../../../../../structures/state/utils/readings/matchesContainerKind';
import { readWhole } from '../../../../../structures/state/utils/readings/readWhole';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { divideRecord } from '../../../utils/install/divideRecord';
import { keepOwnRows } from '../../../utils/install/keepOwnRows';
import { placePortion } from '../../../utils/install/placePortion';
import { setObjectSource } from '../../../utils/install/setObjectSource';
import { givesContents } from '../../../utils/selections/givesContents';

/**
 * Divide a loaded value by the declarations that apply. A value whose field shows another type now is all its own: nothing
 * below it belongs to a field, and the rows of a list are the list's own. Where one of the declarations gives the value rows or
 * names without a type of its own, the type of another one only hides them, and they belong to their fields. Where no type hides
 * them, the field of another kind shows the value whole and keeps all of it meanwhile. A place without a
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
  const field = facts?.field ?? state.local[id];
  const sharesType = facts !== undefined && (facts.accept & ~K_NULL) !== 0;
  const givesPlaces = givesContents(facts, state.kind[id]);
  const isWhole =
    !isLeaving &&
    findLiveTwin(state, id) >= 0 &&
    field >= 0 &&
    field !== state.local[id] &&
    sharesType &&
    !givesPlaces;
  if (isWhole) return placePortion(state, id, { kind: 'whole', value: source });
  divideRecord(state, id, (_, child) => isReservedName(state, child, read));
  const live = findLiveTwin(state, id);
  if (!givesPlaces || live < 0 || live === id) return;
  const showsWhole = readWhole(state, live, source) !== undefined;
  if (!showsWhole) keepOwnRows(state, id);
  // As it was loaded: every name that a declaration gives belongs to its field.
  else if (isPlainObject(source)) setObjectSource(state, id, source);
}
