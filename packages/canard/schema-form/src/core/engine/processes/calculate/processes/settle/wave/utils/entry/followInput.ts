import type { State } from '../../../../../structures/state/types/state';
import { publishWave } from '../publish/publishWave';
import { evaluateStructure } from '../structure/evaluateStructure';
import { bringsHiddenRows } from './bringsHiddenRows';
import { completeWave } from './completeWave';
import { divideKept } from './divideKept';
import { dropHiddenCarried } from './dropHiddenCarried';
import { copyForm } from './firstReading/copyForm';
import { followLayout } from './followLayout';
import { readFirstForm } from './readFirstForm';

/**
 * Let the layout follow the installed input. Its conditions read the form it found: the rows it added or moved where they
 * arrive, and what it wrote to addresses that are not live as it was written.
 * @param state - The state with the input installed.
 */
export function followInput(state: State): void {
  publishWave(state);
  const first = readFirstForm(state);
  evaluateStructure(state, first);
  const form = first ?? (bringsHiddenRows(state) ? copyForm(state) : undefined);
  divideKept(state, first?.view ?? state);
  followLayout(state, first?.view ?? state);
  dropHiddenCarried(state, first?.view ?? state);
  completeWave(state, true, form);
}
