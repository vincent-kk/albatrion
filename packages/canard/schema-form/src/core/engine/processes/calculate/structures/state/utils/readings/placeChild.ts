import { isPlainObject } from '@winglet/common-utils/filter';

import { VIRTUAL } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { readStoredCopy } from './readStoredCopy';
import { readUnownedValue } from './readUnownedValue';
import { readView } from './readView';

/**
 * Give the value a container's output places for one child: its solved value as the output shows it (`readView`), or
 * what the container itself has at a place that shows no field. A list has the value of the row there. An object whose
 * record the open step has yet to divide holds the names of its fields too, and they show as their addresses read.
 * Every way to make the output of a container takes its places from here. An array keeps the position of an absent value;
 * an object has no key for it.
 * @param state - The state; reads `solved` and the field's output rule.
 * @param child - A child occurrence of a live container (an array item root or a declared child of an object).
 * @param outputs - The outputs the child's is taken from: those rules read, or the published ones.
 * @returns The placed value; undefined for a virtual group, an absent value or an omitted one.
 */
export function placeChild(
  state: FormReading,
  child: number,
  outputs: readonly unknown[] = state.solved,
): unknown {
  if (state.kind[child] === VIRTUAL) return undefined;
  if (state.live[child]) return readView(state, child, outputs[child]);
  const own = state.ownRows[state.slot[child]];
  if (own !== undefined)
    return readStoredCopy(
      outputs === state.published ? state.publishedCopies : state.solvedCopies,
      own,
    );
  const record = state.stored[state.slot[state.parent[child]]];
  return isPlainObject(record) && !state.ownRecords.has(record)
    ? readUnownedValue(state, child)
    : undefined;
}
