import {
  K_ARRAY,
  K_NULL,
  K_OBJECT,
} from '../../../contract/utils/kinds/kindBits';
import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { readSelection } from '../selections/readSelection';

/**
 * Tell whether a stored `null` stands for a vacant position: an array item whose kinds include neither `null` nor a
 * container cannot read it, and a list writes an empty position that way in JSON.
 * @param state - The state; reads the stored source, the parent's kind and the accepted kinds.
 * @param id - A leaf occurrence.
 * @returns True when the item's `null` source is an empty position and not a mismatch.
 */
export function isNullVacancy(state: FormReading, id: number): boolean {
  if (
    state.stored[state.slot[id]] !== null ||
    state.kind[state.parent[id]] !== ARRAY
  )
    return false;
  const graph = state.template[id];
  const local = state.local[id];
  const selected = graph.selections?.has(local)
    ? readSelection(state, id)?.accept
    : undefined;
  return (
    ((selected ?? graph.accept[local]) & (K_NULL | K_OBJECT | K_ARRAY)) === 0
  );
}
