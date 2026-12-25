import { isEmptyOutput } from '../../../../../../foundations/utils/projection/isEmptyOutput';
import type { FormReading } from '../../types/formReading';
import { omitsEmpty } from './omitsEmpty';
import { projectOutput } from './projectOutput';

/**
 * Show a local reading as it appears at the field's path in the output: an array without the end it trims
 * (`projectOutput`), and undefined when it is empty and the field omits empty values (`omitsEmpty`). A root object or
 * array stays, however empty it is.
 * @param state - The state; reads the parent's kind and the field's options.
 * @param id - An occurrence id. One that is no field, such as a condition, reads unchanged.
 * @param value - The field's local reading, such as its solved value.
 * @returns The reading, or undefined where the output leaves it out.
 */
export function readView(state: FormReading, id: number, value: unknown): unknown {
  // A number or a truth value is never empty and loses nothing.
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  const output = projectOutput(state, id, value);
  if (!isEmptyOutput(output)) return output;
  if (state.parent[id] < 0 && (state.slot[id] !== 0 || typeof output === 'object')) return output;
  return omitsEmpty(state, id) ? undefined : output;
}
