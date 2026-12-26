/** Flags a regular expression literal may carry. */
const REGEXP_FLAGS = 'dgimsuyv';

/** Whitespace between a literal and the token after it. */
const WHITESPACE = /\s/;

/** A character that opens an operand, so the slash before it divides a path. */
const OPERAND_START = /[\w$("'`#@[{!~/]/;

/**
 * Read the flags and check that a new operand does not follow the literal.
 * @param expression - Authored expression text
 * @param closingIndex - Position of the closing slash
 * @returns The exclusive end including flags, or -1 if another operand follows
 */
export const readPatternEnd = (
  expression: string,
  closingIndex: number,
): number => {
  let end = closingIndex + 1;
  while (end < expression.length && REGEXP_FLAGS.includes(expression[end]))
    end++;
  let after = end;
  while (after < expression.length && WHITESPACE.test(expression[after]))
    after++;
  if (after < expression.length && OPERAND_START.test(expression[after]))
    return -1;
  return end;
};
