import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { readSelection } from '../selections/readSelection';
import { readAs } from '../values/readAs';

/**
 * Read a source that an object or a list shows whole, without dividing it into fields: an object without keys such as a Date in
 * an object field, or a value of another kind that the types in effect take, such as null, a text where a text is stated, or any
 * value while no declaration that applies states a type.
 * @param state - The form; reads the kind of the field and the types in effect.
 * @param id - A field occurrence.
 * @param source - The source to read.
 * @returns The value that shows, as a leaf with these types would read it; undefined where the field divides the source or
 *   cannot read it, and for a leaf.
 */
export function readWhole(
  state: FormReading,
  id: number,
  source: unknown,
): unknown {
  const kind = state.kind[id];
  if (kind !== OBJECT && kind !== ARRAY) return undefined;
  const isDivided = kind === OBJECT ? isPlainObject(source) : isArray(source);
  if (isDivided) return undefined;
  const selected = state.selectionAt[id] && readSelection(state, id);
  return readAs(selected ? selected.accept : state.acceptAt[id], source);
}
