import type { State } from '../../../../../structures/state/types/state';
import { holdOwnPlace } from '../../../utils/install/holdOwnPlace';
import { divideLoaded } from './divideLoaded';
import { type GrantedStep, grantEntry } from './grantEntries/grantEntry';
import { holdEntry } from './holdEntry';
import { isBelowCutList } from './isBelowCutList';
import { joinProposal } from './joinProposal';
import { readDecided } from './readDecided';
import { startInsertedItem } from './startInsertedItem';
import { takePortions } from './takePortions';

/**
 * Give every field that appears its value at once: what the input supplies for it or the source it kept, else its
 * default. A value a rule wrote to the address before the field appeared counts only when there is neither; what it says
 * of names and rows without a field joins the others. Any value but the rule's is protected from the rules until the
 * input settles; the empty container a row without a value starts as is not.
 * @param state - The state after a layout step; empties `entering`, stores sources, journaled.
 * @param isInput - Whether the step is the first one of the caller's input.
 */
export function grantEntries(state: State, isInput: boolean): void {
  const { entering, rows, loaded } = state.work;
  let step: GrantedStep | undefined;
  // Most steps show no field, so what one needs is made for those that do.
  if (entering.size > 0) {
    step = {
      isInput,
      claimed: [],
      proposed: [],
      closed: new Map(),
      cut: new Map(),
    };
    entering.takeByDepth(state, grantEntry, step);
  }
  const read = readDecided(state);
  if (rows.size > 0) rows.takeEach(state, holdOwnPlace, read);
  // Some values came with the fields that took them; a row that still waits is divided as no condition of it applies.
  if (loaded.size > 0) loaded.takeEach(state, divideLoaded, read);
  if (step) {
    for (const id of step.claimed) holdEntry(state, id);
    for (const [id, value] of step.proposed) joinProposal(state, id, value);
    if (state.work.cutByList.size > 0) endBelowCutLists(state, step);
  }
  // Nobody gave the empty container a new row starts as, so it comes after what is protected.
  startInsertedItem(state);
}
/**
 * Let what does not show inside a container that appeared below a list given anew have what the rule gave it, or nothing:
 * the container keeps the value it appeared with, but does not go on. The other layouts of its address do not show, so they end as well.
 */
function endBelowCutLists(
  state: State,
  { claimed, proposed }: GrantedStep,
): void {
  const given = new Map(proposed);
  for (const id of claimed)
    if (isBelowCutList(state, id))
      for (const twin of state.selectionAt[id]?.twins ?? [state.local[id]])
        takePortions(state, state.instanceMap[id][twin], given.get(id)?.value);
}
