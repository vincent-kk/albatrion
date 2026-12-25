import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { State } from '../../../../../structures/state/types/state';
import { hasNullContainerSource } from '../../../../../structures/state/utils/readings/hasNullContainerSource';
import { storeHidden } from '../../../utils/install/storeHidden';
import { evaluateStructure } from '../structure/evaluateStructure';
import type { FormCopy } from './firstReading/copyForm';
import { followLayout } from './followLayout';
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
 * @param form - The form that step was decided on. The rows the input wrote to a list that appears are decided on the
 *   same form, before any default, and appear in the same step.
 */
export function grantEntries(
  state: State,
  isInput: boolean,
  form?: FormCopy,
): void {
  const entered: number[] = [];
  const closed = new Set<number>();
  const waiting: number[] = [];
  for (;;) {
    for (const id of takeEntering(state)) {
      if (!closeBelowNull(state, id, closed)) grantField(state, id, isInput);
      entered.push(id);
      if (form) holdDefaultRows(state, id, waiting);
    }
    if (!form || state.work.layoutQueue.size === 0) break;
    // Every list has its value now, so its rows appear with what it brings.
    evaluateStructure(state, form);
    followLayout(state);
  }
  for (const row of waiting) state.work.layoutQueue.add(row);
  holdOwnRows(state);
  startInsertedItem(state);
  for (const id of entered) holdEntry(state, id);
}
/**
 * Give nothing to a field below a null: it leaves with the next step. What was written there still ends the source it kept.
 * @param state - The state after a layout step; journals the cleared source.
 * @param id - A live field that appears; its parent has been handled.
 * @param closed - The fields this step gives nothing; gains the field.
 * @returns Whether the field lies below a null.
 */
function closeBelowNull(
  state: State,
  id: number,
  closed: Set<number>,
): boolean {
  const parent = state.parent[id];
  if (!closed.has(parent) && !hasNullContainerSource(state, parent))
    return false;
  closed.add(id);
  const written = state.work.parked.get(state.slot[id]);
  if (written) storeHidden(state, id, written.value);
  return true;
}
/**
 * Leave the rows of a default to the next step. The form a step was decided on holds what the input brought but no
 * default, so their conditions would read nothing there.
 * @param state - The state; `layoutQueue` loses the rows.
 * @param id - A field that took its value.
 * @param waiting - Gains the rows.
 */
function holdDefaultRows(state: State, id: number, waiting: number[]): void {
  if (state.kind[id] !== ARRAY || state.markedAt[id] !== state.operation)
    return;
  for (const row of state.items[id]!)
    if (state.work.layoutQueue.delete(row)) waiting.push(row);
}
/** Empty `entering` into the order the fields take their values: a field after its parent. */
function takeEntering(state: State): readonly number[] {
  if (state.work.entering.size === 0) return EMPTY_LIST;
  const levels: number[][] = [];
  for (const id of state.work.entering)
    if (state.live[id]) (levels[state.depth[id]] ??= []).push(id);
  state.work.entering.clear();
  return levels.flat();
}
