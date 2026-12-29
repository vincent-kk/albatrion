import type { FormReading } from '../../types/formReading';
import { readWhole } from './readWhole';

/**
 * Tell whether a container reads its source whole (`readWhole`), so that no field shows below it.
 * @param state - The sources and the kinds in effect.
 * @param id - A field occurrence.
 * @returns Whether the source closes the fields below.
 */
export function closesFields(state: FormReading, id: number): boolean {
  return readWhole(state, id, state.stored[state.slot[id]]) !== undefined;
}
