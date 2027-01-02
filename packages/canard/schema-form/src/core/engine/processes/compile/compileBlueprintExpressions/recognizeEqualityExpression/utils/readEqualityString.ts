import type { Dictionary, Optional } from '@aileron/declare';

import {
  CLOSE_BRACE,
  EMPTY_STRING,
  NEW_LINE,
  OPEN_BRACE,
} from '@/schema-form/constants/textDelimiters';
import {
  EXPRESSION_BACKSLASH,
  EXPRESSION_DOUBLE_QUOTE,
  EXPRESSION_SINGLE_QUOTE,
} from '@/schema-form/core/engine/processes/compile/constants/expressionSyntax';
import {
  DECIMAL_DIGIT_END,
  DECIMAL_DIGIT_START,
  HEXADECIMAL_DIGITS,
} from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/recognizeEqualityExpression/constants/characterClasses';
import {
  STRING_HEX_ESCAPE_KEY,
  STRING_UNICODE_ESCAPE_KEY,
} from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/recognizeEqualityExpression/constants/stringSyntax';

import type { EqualityLiteralRead } from './types';

/** Allowed single-character escapes; unknown identity escapes are rejected. */
const SIMPLE_ESCAPES: Readonly<Dictionary<string>> = {
  [EXPRESSION_BACKSLASH]: '\\',
  [EXPRESSION_SINGLE_QUOTE]: "'",
  [EXPRESSION_DOUBLE_QUOTE]: '"',
  b: '\b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
  v: '\v',
};

/**
 * Decode a quoted literal without invoking the JavaScript compiler or evaluator.
 * @param source - Substituted expression whose quote starts at start
 * @param start - Index of a single or double quote
 * @returns Decoded value and next cursor, or undefined for unsupported escapes
 */
export const readEqualityString = (
  source: string,
  start: number,
): Optional<EqualityLiteralRead> => {
  const quote = source[start];
  let value = EMPTY_STRING;
  let index = start + 1;
  while (index < source.length) {
    const character = source[index++];
    if (character === quote) return { value, end: index };
    if (
      character === NEW_LINE ||
      character === '\r' ||
      character === '\u2028' ||
      character === '\u2029'
    )
      return;
    if (character !== EXPRESSION_BACKSLASH) {
      value += character;
      continue;
    }
    const escape = source[index++];
    const simple = SIMPLE_ESCAPES[escape];
    if (simple !== undefined) {
      value += simple;
      continue;
    }
    if (escape === '0') {
      if (
        source[index] >= DECIMAL_DIGIT_START &&
        source[index] <= DECIMAL_DIGIT_END
      )
        return;
      value += '\0';
      continue;
    }
    if (
      escape !== STRING_HEX_ESCAPE_KEY &&
      escape !== STRING_UNICODE_ESCAPE_KEY
    )
      return;
    const braced =
      escape === STRING_UNICODE_ESCAPE_KEY && source[index] === OPEN_BRACE;
    const length = escape === STRING_HEX_ESCAPE_KEY ? 2 : 4;
    if (braced) index++;
    let code = 0;
    let digits = 0;
    while (
      index < source.length &&
      (braced ? source[index] !== CLOSE_BRACE : digits < length)
    ) {
      const character = source[index++].toLowerCase();
      const digit = HEXADECIMAL_DIGITS.indexOf(character);
      if (digit < 0) return;
      code = code * 16 + digit;
      if (code > 0x10ffff) return;
      digits++;
    }
    if (braced) {
      if (digits === 0 || source[index++] !== CLOSE_BRACE) return;
      value += String.fromCodePoint(code);
    } else {
      if (digits !== length) return;
      value += String.fromCharCode(code);
    }
  }
  return undefined;
};
