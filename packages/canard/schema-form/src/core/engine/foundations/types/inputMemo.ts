/** Counts the inputs of a form. */
export interface InputCount {
  /** Goes up by one with every input. */
  count: number;
}

/** A kept answer with the input that used it last. */
interface UsedAnswer<Answer> {
  /** What was asked for. */
  readonly answer: Answer;
  /** The number of that input. */
  usedAt: number;
}

/**
 * Answers that are forgotten between inputs and never within one. What the current input and the two before it used stays,
 * however much that is: rows can need more answers at once than any limit, and a condition that turns and turns back needs those
 * of the input before the last. Anything else goes once there are more answers than the limit.
 */
export interface InputMemo<Answer> {
  /** How many answers stay without a look at their use. */
  readonly limit: number;
  /** The count of the form that asks. */
  readonly inputs: InputCount;
  /** The answers by what was asked. */
  readonly entries: Map<string, UsedAnswer<Answer>>;
  /** The input that looked last for what to forget. */
  sweptAt: number;
}
