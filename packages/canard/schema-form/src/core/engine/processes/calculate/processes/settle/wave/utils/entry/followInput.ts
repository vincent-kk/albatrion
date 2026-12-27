import type { State } from '../../../../../structures/state/types/state';
import { publishWave } from '../publish/publishWave';
import { evaluateStructure } from '../structure/evaluateStructure';
import { completeWave } from './completeWave';
import { dropHiddenCarried } from './dropHiddenCarried';
import { listFirstLayout } from './firstReading/listFirstLayout';
import { followLayout } from './followLayout';
import { showFirstLayout } from './showFirstLayout';

/**
 * Let the layout follow the installed input. Its conditions read the form it found: the rows it added or moved where they
 * arrive, and what it wrote to addresses that are not live as it was written.
 * @param state - The state with the input installed.
 */
export function followInput(state: State): void {
  const layout = listFirstLayout(state);
  state.work.arrivals.clear();
  publishWave(state);
  showFirstLayout(state, layout);
  evaluateStructure(state);
  followLayout(state);
  dropHiddenCarried(state);
  completeWave(state, true);
}
