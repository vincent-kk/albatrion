import { JSON_POINTER_PATH_STICKY_REGEX } from '../regex';
import { readCommentEnd } from './readCommentEnd';

/** Operators that leave the next slash in operand position after a path. */
const BEFORE_OPERAND = /(?:[!~?:=><,;(&|^%*+-]|\b(?:in|instanceof|of))\s*$/;

/**
 * Check whether a possible closing slash starts a comment or the next path.
 * @param expression - Authored expression text
 * @param pathEnd - Exclusive end of the first path
 * @param closingIndex - Position of the candidate closing slash
 * @returns True when the slash continues the expression after the first path
 */
export const continuesPathExpression = (
  expression: string,
  pathEnd: number,
  closingIndex: number,
): boolean => {
  if (closingIndex <= pathEnd) return false;
  if (readCommentEnd(expression, closingIndex) >= 0) return true;
  JSON_POINTER_PATH_STICKY_REGEX.lastIndex = closingIndex;
  return (
    JSON_POINTER_PATH_STICKY_REGEX.test(expression) &&
    BEFORE_OPERAND.test(expression.slice(pathEnd, closingIndex))
  );
};
