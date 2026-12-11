import type { Form } from '../../types/form';
import { readView } from './readView';

/**
 * Read the value at a field's path in the form's output (MODEL line 162): what expressions and handlers read.
 * @param form - The form; reads `solved`.
 * @param id - An occurrence id.
 * @returns The solved value as seen in the output, undefined when it is omitted there.
 */
export function readOutput(form: Form, id: number): unknown {
  return readView(form, id, form.solved[id]);
}
