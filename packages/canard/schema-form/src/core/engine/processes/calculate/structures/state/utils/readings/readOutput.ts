import type { FormReading } from '../../types/formReading';
import { readView } from './readView';

/**
 * Read the value at a field's path in the form's output (MODEL line 162): what expressions and handlers read.
 * @param state - The state; reads `solved`.
 * @param id - An occurrence id.
 * @returns The solved value as seen in the output, undefined when it is omitted there.
 */
export function readOutput(state: FormReading, id: number): unknown {
  return readView(state, id, state.solved[id]);
}
