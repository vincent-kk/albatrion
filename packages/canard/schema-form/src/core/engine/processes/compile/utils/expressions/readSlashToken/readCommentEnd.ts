import { NEW_LINE } from '@/schema-form/constants/textDelimiters';
import {
  EXPRESSION_ASTERISK,
  EXPRESSION_SLASH,
} from '@/schema-form/core/engine/processes/compile/constants/expressionSyntax';

/**
 * Read a line or block comment starting at a slash.
 * @param expression - Authored expression text
 * @param index - Position of the opening slash
 * @returns The exclusive comment end, or -1 if the slash opens no comment
 */
export const readCommentEnd = (expression: string, index: number): number => {
  const next = expression[index + 1];
  if (next === EXPRESSION_SLASH) {
    const end = expression.indexOf(NEW_LINE, index);
    return end < 0 ? expression.length : end;
  }
  if (next === EXPRESSION_ASTERISK) {
    const end = expression.indexOf('*/', index + 2);
    return end < 0 ? expression.length : end + 2;
  }
  return -1;
};
