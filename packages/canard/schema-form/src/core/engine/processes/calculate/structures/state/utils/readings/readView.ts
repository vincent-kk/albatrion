import { isEmptyOutput } from '../../../../../../foundations/utils/projection/isEmptyOutput';
import type { FormReading } from '../../types/formReading';
import { omitsEmpty } from './omitsEmpty';

/**
 * Show a local reading as it appears at the field's path in the output: undefined when it is empty and the field
 * omits empty values (`omitsEmpty`). A root object or array stays, however empty it is.
 * @param state - The state; reads the parent's kind and the field's options.
 * @param id - An occurrence id. One that is no field, such as a condition, reads unchanged.
 * @param value - The field's local reading, such as its solved value.
 * @returns The reading, or undefined where the output leaves it out.
 */
export function readView(state: Pick<FormReading, 'parent' | 'kind' | 'slot' | 'template' | 'local'>, id: number, value: unknown): unknown {
  if (!isEmptyOutput(value)) return value;
  if (state.parent[id] < 0 && (state.slot[id] !== 0 || typeof value === 'object')) return value;
  return omitsEmpty(state, id) ? undefined : value;
}
