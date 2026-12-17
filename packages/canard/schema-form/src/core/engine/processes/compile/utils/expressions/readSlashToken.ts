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
  let close = index + 1;
  let isInClass = false;
  let hasRegexSyntax = false;
  for (; close < expression.length; close++) {
    const char = expression[close];
    if (char === NEW_LINE) return -1;
    if (char === EXPRESSION_BACKSLASH) {
      hasRegexSyntax = true;
      close++;
    } else if (char === '[') {
      hasRegexSyntax = true;
      isInClass = true;
    } else if (char === ']') isInClass = false;
    else if (char === EXPRESSION_SLASH && !isInClass) break;
  }
  if (close >= expression.length) return -1;
  let end = close + 1;
  while (end < expression.length && REGEXP_FLAGS.includes(expression[end]))
    end++;
  let after = end;
  while (after < expression.length && WHITESPACE.test(expression[after]))
    after++;
  if (after < expression.length && OPERAND_START.test(expression[after]))
    return -1;
  // Character classes and escapes make the body a regex; other absolute spellings keep path priority.
  if (hasRegexSyntax) return end;
  JSON_POINTER_PATH_STICKY_REGEX.lastIndex = index;
  const path = JSON_POINTER_PATH_STICKY_REGEX.exec(expression);
  if (path === null || index + path[0].length === close) return end;
  return path[0];
};
