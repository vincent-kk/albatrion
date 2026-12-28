import type { State } from '../../../../structures/state/types/state';
import { advanceSnapshot } from '../../utils/snapshot/advanceSnapshot';
import { applyLayout } from './structure/applyLayout';
import { storeSelections } from './structure/storeSelections';

/**
 * Show the fields no condition hides in a form that has seen no input, so its first input finds the field it
 * addresses. They appear in that input, whose waves decide the conditions and supply the defaults.
 * @param state - A form just allocated.
 */
export function openLayout(state: State): void {
  state.work.layoutQueue.add(0);
  advanceSnapshot(state);
  applyLayout(state, storeSelections(state), true);
  state.work.reaches.clear();
  // The first input reads in the snapshot which fields it found.
  advanceSnapshot(state);
}
