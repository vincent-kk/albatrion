import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../../structures/state/types/state';
import type { ParkedValue } from '../../../../../structures/state/types/parkedValue';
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
 * @param state - The state after a layout step; empties `enteringFields`, stores sources, journaled.
 * @param isInput - Whether the step is the first one of the caller's input.
 */
export function grantEntries(state: State, isInput: boolean): void {
  const { enteringFields, rows, loadedContainers } = state.work;
  let step: GrantedStep | undefined;
  // Most steps show no field, so what one needs is made for those that do.
  if (enteringFields.size > 0) {
    step = {
      isInput,
      claimedFields: [],
      proposedValues: [],
      closureByField: new Map(),
      cutByField: new Map(),
    };
    enteringFields.takeByDepth(state, grantEntry, step);
  }
  const read = readDecided(state);
  if (rows.size > 0) rows.takeEach(state, holdOwnPlace, read);
  // Some values came with the fields that took them; a row that still waits is divided as no condition of it applies.
  if (loadedContainers.size > 0) loadedContainers.takeEach(state, divideLoaded, read);
  if (step) {
    for (const id of step.claimedFields) holdEntry(state, id);
    for (const [id, value] of step.proposedValues) joinProposal(state, id, value);
    if (state.work.listCutContainers.size > 0) endBelowCutLists(state, step);
  }
  // Nobody gave the empty container a new row starts as, so it comes after what is protected.
  startInsertedItem(state);
}
/** Read what a rule gave the places inside a field that appeared: nothing where the field came back without a container. */
function readGiven(
  state: State,
  id: number,
  given: ReadonlyMap<number, ParkedValue>,
): unknown {
  const source = state.stored[state.slot[id]];
  return isArray(source) || isPlainObject(source) ? given.get(id)?.value : undefined;
}
/**
 * Let what does not show inside a container that appeared below a list given anew have what the rule gave it, or nothing:
 * the container keeps the value it appeared with, but does not go on. The other layouts of its address do not show, so they end as well.
 */
function endBelowCutLists(
  state: State,
  { claimedFields, proposedValues }: GrantedStep,
): void {
  const given = new Map(proposedValues);
  for (const id of claimedFields)
    if (isBelowCutList(state, id))
      for (const twin of state.selectionAt[id]?.twins ?? [state.local[id]])
        takePortions(state, state.instanceMap[id][twin], readGiven(state, id, given));
}
