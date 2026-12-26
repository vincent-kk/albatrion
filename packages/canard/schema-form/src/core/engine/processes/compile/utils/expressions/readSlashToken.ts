import { NEW_LINE } from '@/schema-form/constants/textDelimiters';
import {
  EXPRESSION_ASTERISK,
  EXPRESSION_BACKSLASH,
  EXPRESSION_SLASH,
} from '@/schema-form/core/engine/processes/compile/constants/expressionSyntax';

import { JSON_POINTER_PATH_STICKY_REGEX } from './regex';

/** Flags a regular expression literal may carry. */
const REGEXP_FLAGS = 'dgimsuyv';

/** Whitespace between a literal and the token after it. */
const WHITESPACE = /\s/;

/** A character that opens an operand, so the slash before it divides a path. */
const OPERAND_START = /[\w$("'`#@[{!~/]/;

/** Two operands cannot be adjacent. The word operators can follow a path. */
const ADJACENT_OPERAND =
  /\s+(?!(?:in|instanceof|of)(?![$\p{ID_Continue}]))[$_\p{ID_Start}\d"'`]/uy;

/** A complete quoted operand may contain escapes and brackets of its own. */
const QUOTED_OPERAND = /(["'`])(?:\\.|(?!\1)[^\\\r\n\u2028\u2029])*\1/y;

/** Operators that leave the next slash in operand position after a path. */
const BEFORE_OPERAND = /(?:[!~?:=><,;(&|^%*+-]|\b(?:in|instanceof|of))\s*$/;

/** A regular expression literal ends before any JavaScript line terminator. */
const LINE_TERMINATOR = /[\r\n\u2028\u2029]/;

/**
 * Classify a slash that can open a comment, regular expression literal or path.
 * @param expression - Authored expression text
 * @param index - Position of a `/` in code
 * @param isAfterValue - True when the slash follows a value, so it can only divide or open a comment
 * @returns The exclusive end of a comment or literal, a matched path, or -1 to continue scanning.
 */
export const readSlashToken = (
  expression: string,
  index: number,
  isAfterValue: boolean,
): number | string => {
  const next = expression[index + 1];
  if (next === EXPRESSION_SLASH) {
    const end = expression.indexOf(NEW_LINE, index);
    return end < 0 ? expression.length : end;
  }
  if (next === EXPRESSION_ASTERISK) {
    const end = expression.indexOf('*/', index + 2);
    return end < 0 ? expression.length : end + 2;
  }
  if (isAfterValue) return -1;
  JSON_POINTER_PATH_STICKY_REGEX.lastIndex = index;
  const path = JSON_POINTER_PATH_STICKY_REGEX.exec(expression)?.[0];
  const pathEnd = path === undefined ? -1 : index + path.length;
  let close = index + 1;
  let isInClass = false;
  let hasClass = false;
  let requiresPattern = path === undefined;
  for (; close < expression.length; close++) {
    const char = expression[close];
    if (!requiresPattern && close === pathEnd && !isInClass) {
      if (char === ')' || char === ']' || char === '}') return path ?? -1;
      ADJACENT_OPERAND.lastIndex = close;
      requiresPattern = ADJACENT_OPERAND.test(expression);
    }
    if (!requiresPattern && close > pathEnd) {
      QUOTED_OPERAND.lastIndex = close;
      if (QUOTED_OPERAND.test(expression)) {
        close = QUOTED_OPERAND.lastIndex - 1;
        continue;
      }
    }
    if (LINE_TERMINATOR.test(char)) return path ?? -1;
    if (char === EXPRESSION_BACKSLASH) {
      if (LINE_TERMINATOR.test(expression[close + 1])) return path ?? -1;
      requiresPattern = true;
      close++;
    } else if (char === '[') {
      hasClass = true;
      isInClass = true;
    } else if (char === ']') isInClass = false;
    else if (char === EXPRESSION_SLASH && !isInClass) break;
  }
  if (close >= expression.length) return path ?? -1;
  let end = close + 1;
  while (end < expression.length && REGEXP_FLAGS.includes(expression[end]))
    end++;
  let after = end;
  while (after < expression.length && WHITESPACE.test(expression[after]))
    after++;
  if (after < expression.length && OPERAND_START.test(expression[after]))
    return path ?? -1;
  if (path === undefined || requiresPattern || close === pathEnd) return end;
  if (!hasClass) return path;
  if (close > pathEnd) {
    const following = expression[close + 1];
    if (following === EXPRESSION_SLASH || following === EXPRESSION_ASTERISK)
      return path;
    JSON_POINTER_PATH_STICKY_REGEX.lastIndex = close;
    if (
      JSON_POINTER_PATH_STICKY_REGEX.test(expression) &&
      BEFORE_OPERAND.test(expression.slice(pathEnd, close))
    )
      return path;
  }
  return end;
};
