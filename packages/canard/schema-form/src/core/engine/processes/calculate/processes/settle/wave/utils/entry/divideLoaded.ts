import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import { K_NULL } from '../../../../../structures/contract/utils/kinds/kindBits';
import type { ReadDecision } from '../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { matchesContainerKind } from '../../../../../structures/state/utils/readings/matchesContainerKind';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { divideRecord } from '../../../utils/install/divideRecord';
import { placePortion } from '../../../utils/install/placePortion';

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
  const field = facts?.field ?? state.local[id];
  const sharesType = facts !== undefined && (facts.accept & ~K_NULL) !== 0;
  const givesPlaces = facts?.selections.some(({ children }) =>
    state.kind[id] === OBJECT ? children?.hasNames : children?.hasRows,
  );
  const isWhole =
    !isLeaving &&
    findLiveTwin(state, id) >= 0 &&
    field >= 0 &&
    field !== state.local[id] &&
    sharesType &&
    !givesPlaces;
  if (isWhole) placePortion(state, id, { kind: 'whole', value: source });
  else
    divideRecord(state, id, (_, child) => isReservedName(state, child, read));
}
