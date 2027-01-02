import type { State } from '../../../../../structures/state/types/state';
import { askLayout } from '../../../utils/queue/askLayout';
import { publishWave } from '../publish/publishWave';
import { evaluateStructure } from '../structure/evaluateStructure';
import { completeWave } from './completeWave';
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
  publishWave(state);
  showFirstLayout(state, layout);
  // What it wrote to an address without a field is a value there, and can choose another place.
  for (const slot of state.work.parkedValues.keys()) askLayout(state, slot);
  evaluateStructure(state);
  followLayout(state, true);
  // A field of a moved row that this step does not show appears anew later, also to its rules.
  state.work.carriedMemories.clear();
  completeWave(state, true);
}
