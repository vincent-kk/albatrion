import { OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { isOpaqueObject } from '../values/isOpaqueObject';
import { acceptsNullContainer } from './acceptsNullContainer';

/**
 * Tell whether a container reads its source whole, so that no field shows below it: an accepted null, or an object
 * without keys such as a Date in an object field.
 * @param state - The sources and the kinds in effect.
 * @param id - A field occurrence.
 * @returns Whether the source closes the fields below.
 */
export function closesFields(state: FormReading, id: number): boolean {
  const source = state.stored[state.slot[id]];
  if (source === null) return acceptsNullContainer(state, id);
  return state.kind[id] === OBJECT && isOpaqueObject(source);
}
