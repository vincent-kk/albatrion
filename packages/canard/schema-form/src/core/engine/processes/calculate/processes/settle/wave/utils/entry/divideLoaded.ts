import type { State } from '../../../../../structures/state/types/state';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { divideRecord } from '../../../utils/install/divideRecord';
import { placePortion } from '../../../utils/install/placePortion';
import { isDeclaredPlace } from './isDeclaredPlace';

/**
 * Divide the values an input loaded, once their layout is decided. A value whose field has another type now is all its
 * own: nothing below it belongs to a field. A record at an address nothing declares for now stays whole: it is kept for
 * the branch it was written under.
 * @param state - The state; `loaded` keeps the objects and lists that are not divided yet.
 * @param isDecided - Tells whether a value is divided by the layout it has now.
 * @param isReserved - Tells whether a name belongs to its field; the applied declarations decide when it is left out.
 */
export function divideLoaded(
  state: State,
  isDecided: (id: number) => boolean,
  isReserved?: (state: State, child: number) => boolean,
): void {
  const { loaded } = state.work;
  const waiting = loaded.filter((id) => !isDecided(id));
  for (const id of loaded) {
    if (!isDecided(id) || liesInOwnRow(state, id)) continue;
    const field = readSelection(state, id)?.field ?? state.local[id];
    if (field >= 0 && field !== state.local[id])
      placePortion(state, id, {
        kind: 'whole',
        value: state.stored[state.slot[id]],
      });
    else if (isDeclaredPlace(state, id)) divideRecord(state, id, isReserved);
  }
  loaded.length = 0;
  loaded.push(...waiting);
}
/** Tell whether an array holds the row a value lies in, so nothing in it is a field's. */
function liesInOwnRow(state: State, id: number): boolean {
  for (let at = id; at >= 0 && !state.live[at]; at = state.parent[at])
    if (state.ownRows[state.slot[at]]) return true;
  return false;
}
