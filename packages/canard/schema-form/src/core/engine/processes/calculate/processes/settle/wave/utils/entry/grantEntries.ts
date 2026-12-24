import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { applyStructure } from '../structure/applyStructure';
import { evaluateStructure } from '../structure/evaluateStructure';
import { divideLoaded } from './divideLoaded';
import type { FormCopy } from './firstReading/copyForm';
import { grantField } from './grantField';
import { holdEntry } from './holdEntry';
import { holdOwnRows } from './holdOwnRows';
import { startInsertedItem } from './startInsertedItem';

/**
 * Give every field that appears its value at once: what the input supplies for it or the source it kept, else its
 * default. A value a rule wrote to the address before the field appeared counts only when there is neither. Whatever
 * value a field appears with is protected from the rules until the input settles.
 * @param state - The state after a layout step; empties `entering`, stores sources, journaled.
 * @param isInput - Whether the step is the first one of the caller's input.
 * @param form - The form that step was decided on. The rows a list brings with it are decided on the same form, before
 *   any default, and appear in the same step.
 */
export function grantEntries(
  state: State,
  isInput: boolean,
  form?: FormCopy,
): void {
  const levels: number[][] = [];
  collectEntering(state, levels);
  for (let depth = 0; depth < levels.length; depth++) {
    for (const id of levels[depth] ?? []) grantField(state, id, isInput);
    if (!form || state.work.layoutQueue.size === 0) continue;
    evaluateStructure(state, form);
    applyStructure(state);
    collectEntering(state, levels);
  }
  holdOwnRows(state);
  divideLoaded(state, () => true);
  startInsertedItem(state);
  for (const id of levels.flat()) holdEntry(state, id);
}
/** Add the fields that appeared to their levels: a field takes its value after its parent. */
function collectEntering(state: State, levels: number[][]): void {
  divideLoaded(state, (id) => findLiveTwin(state, id) >= 0);
  for (const id of state.work.entering)
    if (state.live[id]) (levels[state.depth[id]] ??= []).push(id);
  state.work.entering.clear();
}
