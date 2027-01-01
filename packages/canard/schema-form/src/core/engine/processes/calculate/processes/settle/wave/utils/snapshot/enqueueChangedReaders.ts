import {
  ARRAY,
  CELL,
  SELECTION,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { askLayout } from '../../../utils/queue/askLayout';
import { compareAddress } from './enqueueChangedReaders/compareAddress';
import { enqueueIfChanged } from './enqueueChangedReaders/enqueueIfChanged';

/**
 * Queue what reads an address that shows another value than the snapshot does. The nearest live field above an address
 * without one tells what shows there, so each changed place is followed down to the next field that stays. An address whose value chooses
 * its field is asked again, whichever way the value came.
 * @param state - The state with its outputs published and the snapshot not advanced yet; the readers join their queues.
 * @param places - The occurrences that differ from the snapshot.
 */
export function enqueueChangedReaders(
  state: State,
  places: Iterable<number>,
): void {
  const seen = new Set<number>();
  for (const id of places) {
    // An ended row is no address of the form, so nothing that read it is asked again.
    if (id >= state.kind.length || state.work.endedOccurrences.has(id)) continue;
    if (state.kind[id] <= ARRAY) {
      if (state.selectionAt[id]) askLayout(state, id);
      compareAddress(state, id, seen);
    } else if (state.kind[id] === CELL) enqueueIfChanged(state, id);
    else if (state.kind[id] === SELECTION) {
      const plan = state.template[id].selections!.get(state.local[id])!;
      compareAddress(state, state.instanceMap[id][plan.twins[0]], seen);
    }
  }
}
