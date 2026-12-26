import { omitTrailingEmptyArray } from '../../../../../../foundations/utils/projection/omitTrailingEmptyArray';
import type { FormReading } from '../../types/formReading';
import { trimsOutput } from './trimsOutput';

/**
 * Show a field's own value as its output does: an array without the empty positions it trims at its end
 * (`trimsOutput`). The array itself keeps them.
 * @param state - The state; reads the setting of the field.
 * @param id - A field occurrence.
 * @param value - The field's local reading, such as its solved value.
 * @returns The trimmed array, the same one for the same array, or the value itself.
 */
export function projectOutput(
  state: FormReading,
  id: number,
  value: unknown,
): unknown {
  return Array.isArray(value) && trimsOutput(state, id)
    ? omitTrailingEmptyArray(value)
    : value;
}
