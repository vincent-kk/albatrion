import { OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { findLiveTwin } from '../selections/findLiveTwin';
import { matchesContainerKind } from './matchesContainerKind';
import { readUnownedValue } from './readUnownedValue';
import { readKeyPath } from './readOwnKey/readKeyPath';

/**
 * Read what the form shows at a name no declaration offers, as it was written: a key of the object that holds it, or a
 * part of what a hidden field's address shows. An object that holds a list cannot read it, so nothing lies below it.
 * @param state - The form; reads liveness and stored records.
 * @param at - A `KEY` occurrence.
 * @returns The value, or undefined when nothing is held there.
 */
export function readOwnKey(state: FormReading, at: number): unknown {
  const { holder, steps } = state.template[at].keyAddresses!.get(
    state.local[at],
  )!;
  const id = state.instanceMap[at][holder];
  const live = findLiveTwin(state, id);
  if (live < 0) return readKeyPath(readUnownedValue(state, id), steps);
  const source = state.stored[state.slot[live]];
  return state.kind[live] === OBJECT && matchesContainerKind(OBJECT, source)
    ? readKeyPath(source, steps)
    : undefined;
}
