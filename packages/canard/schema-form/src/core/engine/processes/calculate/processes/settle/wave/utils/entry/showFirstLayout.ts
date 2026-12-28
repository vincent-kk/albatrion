import type { State } from '../../../../../structures/state/types/state';
import type { Layout } from './firstReading/listFirstLayout';
import { projectLayout } from './firstReading/projectLayout';
import { queueUnreached } from '../structure/queueUnreached';
import { measureReach } from '../structure/measureReach';

/**
 * Let the snapshot show the rows an input added or moved through the declarations of the place where they arrive, as the
 * conditions of its first step read them.
 * @param state - The published state with the input installed and the snapshot advanced.
 * @param layout - What those rows show there (`listFirstLayout`).
 */
export function showFirstLayout(state: State, layout: Layout): void {
  if (layout.size === 0) return;
  projectLayout(state, layout);
  const { snapshot, work } = state;
  queueUnreached(
    state,
    [...work.coveredEntries.keys()].map((id) => [id, measureReach(snapshot, id)] as const),
  );
}
