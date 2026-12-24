import type { State } from '../../../../../structures/state/types/state';
import { publishWave } from '../publish/publishWave';
import { applyStructure } from '../structure/applyStructure';
import { evaluateStructure } from '../structure/evaluateStructure';
import { bringsHiddenRows } from './bringsHiddenRows';
import { completeWave } from './completeWave';
import { divideLoaded } from './divideLoaded';
import { dropHiddenCarried } from './dropHiddenCarried';
import { copyForm } from './firstReading/copyForm';
import { isHiddenRow } from './isHiddenRow';
import { isReservedInRow } from './isReservedInRow';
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
  // The rows of a list that a condition hides when the input arrives keep every declared name for its field.
  divideLoaded(
    state,
    (id) => isHiddenRow(first?.view ?? state, id),
    isReservedInRow,
  );
  applyStructure(state);
  dropHiddenCarried(state, first?.view ?? state);
  completeWave(state, true, form);
}
