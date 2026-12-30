/** Counts the inputs of a form. */
export interface InputCount {
  count: number;
}

/** A kept answer with the input that used it last. */
interface UsedAnswer<Answer> {
  readonly answer: Answer;
  usedAt: number;
}

/**
 * Answers that are forgotten between inputs and never within one. What the current input and the two before it used stays,
 * however much that is: rows can need more answers at once than any limit, and a condition that turns and turns back needs those
 * of the input before the last. Anything else goes once there are more answers than the limit.
 */
export interface InputMemo<Answer> {
  readonly limit: number;
  readonly inputs: InputCount;
  readonly entries: Map<string, UsedAnswer<Answer>>;
  /** The input that looked last for what to forget. */
  sweptAt: number;
}

/**
 * Create an empty memo.
 * @param limit - How many answers are kept without asking when they were used.
 * @param inputs - The count of the form's inputs.
 */
export const createInputMemo = <Answer>(
  limit: number,
  inputs: InputCount,
): InputMemo<Answer> => ({ limit, inputs, entries: new Map(), sweptAt: -1 });

/** Read an answer, which the current input uses thereby. */
export function readMemo<Answer>(
  { entries, inputs }: InputMemo<Answer>,
  key: string,
): Answer | undefined {
  const entry = entries.get(key);
  if (!entry) return undefined;
  entry.usedAt = inputs.count;
  return entry.answer;
}

/** Keep an answer that the current input uses. The first one of an input that finds the memo full forgets. */
export function keepMemo<Answer>(
  memo: InputMemo<Answer>,
  key: string,
  answer: Answer,
): void {
  const { limit, inputs, entries } = memo;
  if (entries.size >= limit && memo.sweptAt !== inputs.count) {
    memo.sweptAt = inputs.count;
    for (const [name, { usedAt }] of entries)
      if (usedAt < inputs.count - 2) entries.delete(name);
  }
  entries.set(key, { answer, usedAt: inputs.count });
}
