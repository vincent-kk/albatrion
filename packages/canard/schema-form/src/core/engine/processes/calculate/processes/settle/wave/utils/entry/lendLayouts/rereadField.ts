import {
  LEAF,
  SELECTION,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { markChanged } from '../../../../utils/cells/markChanged';
import { setLeaf } from '../../../../utils/cells/setLeaf';
import { enqueueReaders } from '../../../../utils/queue/enqueueReaders';
import { enqueueRawReaders } from '../../../../utils/selections/enqueueRawReaders';
import type { Loan } from './listLoans';

/**
 * Read a field again after a loan changed its liveness or its selection, and queue the conditions that see it.
 * @param state - The state; journals the reading.
 * @param loan - The entry that was lent or taken back.
 */
export function rereadField(state: State, { id }: Loan): void {
  if (state.kind[id] === SELECTION) {
    const plan = state.template[id].selections!.get(state.local[id])!;
    for (const twin of plan.twins)
      readAgain(state, state.instanceMap[id][twin]);
  } else readAgain(state, id);
}
/** Publish what a field shows now; a hidden one shows nothing. */
function readAgain(state: State, id: number): void {
  if (state.kind[id] !== LEAF) markChanged(state, id);
  else
    setLeaf(
      state,
      id,
      state.live[id]
        ? state.readAccepted[id](state, id, state.stored[state.slot[id]])
        : undefined,
    );
  // A condition also sees the key an object holds where no field is live.
  enqueueReaders(state, id);
  if (state.template[id].rawReaders) enqueueRawReaders(state, state.slot[id]);
}
