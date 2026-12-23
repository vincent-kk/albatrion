import type { State } from '../../../../../structures/state/types/state';
import { divideLoaded } from './divideLoaded';
import { grantField } from './grantField';
import { holdEntry } from './holdEntry';
import { startInsertedItem } from './startInsertedItem';

/**
 * Give every field that appears its value at once: what the input supplies for it or the source it kept, else its
 * default. A value a rule wrote to the address before the field appeared counts only when there is neither. Whatever
 * value a field appears with is protected from the rules until the input settles.
 * @param state - The state after a layout step; empties `entering`, stores sources, journaled.
 * @param isInput - Whether the step is the first one of the caller's input.
 */
export function grantEntries(state: State, isInput: boolean): void {
  divideLoaded(state);
  const levels: number[][] = [];
  for (const id of state.work.entering)
    if (state.live[id]) (levels[state.depth[id]] ??= []).push(id);
  state.work.entering.clear();
  const entries = levels.flat();
  for (const id of entries) grantField(state, id, isInput);
  startInsertedItem(state);
  for (const id of entries) holdEntry(state, id);
}
