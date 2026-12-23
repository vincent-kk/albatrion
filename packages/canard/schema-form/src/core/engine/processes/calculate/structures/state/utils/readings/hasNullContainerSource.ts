import { acceptsNullContainer } from './acceptsNullContainer';
import type { FormReading } from '../../types/formReading';

/**
 * Tell whether a branch currently reads its null source and closes its children (MODEL 110, 140).
 * @param state - The working sources and selected kinds.
 * @param id - The field occurrence.
 * @returns Whether the field is a container with an accepted null source.
 */
export function hasNullContainerSource(state: FormReading, id: number): boolean {
  return state.stored[state.slot[id]] === null && acceptsNullContainer(state.template[id], state.local[id]);
}
