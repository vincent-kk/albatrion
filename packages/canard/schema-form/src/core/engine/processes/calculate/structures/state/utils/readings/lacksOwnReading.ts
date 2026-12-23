import type { FormReading } from '../../types/formReading';
import { matchesContainerKind } from './matchesContainerKind';

/**
 * Tell whether a container has no reading of its own, because its source is absent or its kind cannot read it. Such a
 * container has no value and reads as undefined unless a child supplies one. The form itself always reads as a container.
 * @param state - The state; reads the kinds and the stored source.
 * @param id - A container occurrence.
 * @returns True for a container below the root without a readable source.
 */
export function lacksOwnReading(
  state: Pick<FormReading, 'parent' | 'kind' | 'slot' | 'stored'>,
  id: number,
): boolean {
  return (
    state.parent[id] >= 0 &&
    !matchesContainerKind(state.kind[id], state.stored[state.slot[id]])
  );
}
