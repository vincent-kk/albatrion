import type { FormReading } from '../../types/formReading';

/**
 * Read the value at a field's path in the form's output (MODEL line 162): what expressions and handlers read.
 * @param state - The state; reads `solved`.
 * @param id - An occurrence id.
 * @returns The solved value as seen in the output, undefined when it is omitted there.
 */
export function readOutput(state: FormReading, id: number): unknown {
  return state.readView[id](state, id, state.solved[id]);
}
