import type { State } from '../../../../../structures/state/types/state';
import { listFirstLayout } from './firstReading/listFirstLayout';
import { projectLayout } from './firstReading/projectLayout';
import { queueUnreached } from '../structure/queueUnreached';
import { measureReach } from '../structure/measureReach';

/**
 * Let the snapshot show the rows an input added or moved through the declarations of the place where they arrive, as the
 * conditions of its first step read them.
 * @param state - The published state with the input installed and the snapshot advanced; empties `arrivals` and `retired`.
 */
export function showFirstLayout(state: State): void {
  const { snapshot } = state;
  const { arrivals, received, retired, coveredEntries } = state.work;
  if (arrivals.size === 0 && received.size === 0) return;
  projectLayout(state, listFirstLayout(state));
  arrivals.clear();
  retired.clear();
  queueUnreached(
    state,
    [...coveredEntries.keys()].map((id) => [id, measureReach(snapshot, id)] as const),
  );
}
