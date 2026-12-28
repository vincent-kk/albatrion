import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { State } from '../../../../../structures/state/types/state';
import { divideLoaded } from './divideLoaded';
import { type GrantedStep, grantEntry } from './grantEntries/grantEntry';
import { holdEntry } from './holdEntry';
import { holdOwnRow } from './holdOwnRow';
import { readDecided } from './readDecided';
import { startInsertedItem } from './startInsertedItem';

/**
 * Give every field that appears its value at once: what the input supplies for it or the source it kept, else its
 * default. A value a rule wrote to the address before the field appeared counts only when there is neither. Whatever
 * value a field appears with is protected from the rules until the input settles.
 * @param state - The state after a layout step; empties `entering`, stores sources, journaled.
 * @param isInput - Whether the step is the first one of the caller's input.
 */
export function grantEntries(state: State, isInput: boolean): void {
  const { entering, rows, loaded } = state.work;
  let entered: readonly number[] = EMPTY_LIST;
  // Most steps show no field, so what one needs is made for those that do.
  if (entering.size > 0) {
    const step: GrantedStep = { isInput, entered: [], closed: new Set() };
    entering.takeByDepth(state, grantEntry, step);
    entered = step.entered;
  }
  const read = readDecided(state);
  if (rows.size > 0) rows.takeEach(state, holdOwnRow, read);
  startInsertedItem(state);
  // Some values came with the fields that took them; a row that still waits is divided as no condition of it applies.
  if (loaded.size > 0) loaded.takeEach(state, divideLoaded, read);
  for (const id of entered) holdEntry(state, id);
}
