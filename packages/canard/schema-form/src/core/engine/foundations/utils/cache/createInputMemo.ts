import type { InputCount } from '../../types/inputMemo';
import type { InputMemo } from '../../types/inputMemo';

/**
 * Create an empty memo.
 * @param limit - How many answers are kept without asking when they were used.
 * @param inputs - The count of the form's inputs.
 */
export const createInputMemo = <Answer>(
  limit: number,
  inputs: InputCount,
): InputMemo<Answer> => ({ limit, inputs, entries: new Map(), sweptAt: -1 });
