import { VIRTUAL } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { readPublishedCopy } from './readPublishedCopy';
import { readView } from './readView';

/**
 * Give the value a container's output places for one child: its solved value as the output shows it (`readView`), or
 * what a list has at the place of a row that shows no field.
 * `buildOutput` assembles every container from it. An array keeps the position of an absent value; an object has no
 * key for it.
 * @param state - The state; reads `solved` and the field's output rule.
 * @param child - A child occurrence of a live container (an array item root or a declared child of an object).
 * @param read - The frozen projection's local reading, when the live Solve columns are not the source.
 * @returns The placed value; undefined for a virtual group, an absent value or an omitted one.
 */
export function placeChild(
  state: FormReading,
  child: number,
  read?: (child: number) => unknown,
): unknown {
  if (state.kind[child] === VIRTUAL) return undefined;
  const own = state.ownRows[state.slot[child]];
  if (own !== undefined && !state.live[child])
    return readPublishedCopy(state, own);
  return readView(state, child, read ? read(child) : state.solved[child]);
}
