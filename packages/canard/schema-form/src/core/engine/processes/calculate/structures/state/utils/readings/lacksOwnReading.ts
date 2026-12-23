import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { matchesContainerKind } from './matchesContainerKind';

/**
 * Tell whether a container that is an array item has no reading of its own, because its source is absent or its kind
 * cannot read it. Such an item is vacant and reads as undefined unless a child supplies a value.
 * @param state - The state; reads the kinds and the stored source.
 * @param id - A container occurrence. One that is no array item always answers false.
 * @returns True for an item without a readable source.
 */
export function lacksOwnReading(
  state: Pick<FormReading, 'parent' | 'kind' | 'slot' | 'stored'>,
  id: number,
): boolean {
  return (
    state.kind[state.parent[id]] === ARRAY &&
    !matchesContainerKind(state.kind[id], state.stored[state.slot[id]])
  );
}
