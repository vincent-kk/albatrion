import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { SelectedFacts } from '../../../graph/types/selection';
import type { State } from '../../types/state';
import { readAs } from '../values/readAs';

/**
 * Take the layout of what an address will hold, where the value decides it. What waits there while nothing shows is the value if the
 * input wrote it. If a rule did, an original goes before it.
 * @param state - The state; read only.
 * @param slot - The slot of the address.
 * @param facts - The facts its declarations select, in any layout.
 * @param isInput - Whether the step is the first one of the caller's input.
 * @returns The facts laid out for the value, or the same ones where the value decides nothing.
 */
export function chooseByValue(
  state: State,
  slot: number,
  facts: SelectedFacts,
  isInput: boolean,
): SelectedFacts {
  if (!facts.byValue) return facts;
  const kept = state.stored[slot];
  const parked = state.work.parkedValues.get(slot);
  const source =
    parked && (isInput || kept === undefined) ? parked.value : kept;
  if (isArray(source)) return facts.byValue.rows;
  // What the types do not take is no value of the field (`readAs`), whatever waits there for another type. In a conflict the types that
  // stay are asked, so the input that the value had goes on.
  return isPlainObject(source) || readAs(facts.placeKinds, source) === undefined
    ? facts.byValue.names
    : facts.byValue.rest;
}
