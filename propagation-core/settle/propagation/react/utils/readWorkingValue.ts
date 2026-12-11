import type { Form } from '../../types/form';
import { readOutput } from '../../utils/readings/readOutput';

/**
 * Reads the working value at a field's path, where an empty container omitted from its parent object reads ⊥.
 * @param form - The mounted form; read only.
 * @param id - An occurrence id.
 * @returns The output of `id` in the working state, undefined (⊥) when it has none.
 */
export function readWorkingValue(form: Form, id: number): unknown {
  return readOutput(form, id);
}
