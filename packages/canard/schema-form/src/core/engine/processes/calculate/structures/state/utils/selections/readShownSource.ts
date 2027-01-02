import type { FormReading } from '../../types/formReading';
import { isReadable } from '../readings/isReadable';
import { readUnownedValue } from '../readings/readUnownedValue';
import { findLiveTwin } from './findLiveTwin';

/**
 * Read the source that an address shows, as a condition reads it: through its field, or what stands there without one. What a field does
 * not read, what the address keeps out of sight and what waits there for a field do not show.
 * @param form - The form that the conditions of a layout step read, its snapshot.
 * @param slot - The slot of the address.
 * @returns The source, undefined where nothing shows.
 */
export function readShownSource(form: FormReading, slot: number): unknown {
  const field = findLiveTwin(form, slot);
  if (field < 0) return readUnownedValue(form, slot);
  const source = form.stored[slot];
  return isReadable(form, field, source) ? source : undefined;
}
