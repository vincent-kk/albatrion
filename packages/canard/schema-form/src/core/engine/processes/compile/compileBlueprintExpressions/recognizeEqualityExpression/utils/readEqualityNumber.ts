import type { Optional } from '@aileron/declare';

import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import {
  DECIMAL_DIGIT_END,
  DECIMAL_DIGIT_START,
  HEXADECIMAL_DIGITS,
} from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/recognizeEqualityExpression/constants/characterClasses';
import {
  NUMERIC_DECIMAL_POINT,
  NUMERIC_NEGATIVE_SIGN,
  RADIX_HEX_PREFIX,
  RADIX_OCTAL_PREFIX,
} from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/recognizeEqualityExpression/constants/numberSyntax';

import type { EqualityLiteralRead } from './types';

/**
 * Decode the admitted finite numeric grammar, keeping unary minus separate.
 * @param source - Substituted expression starting with a digit, dot or unary minus
 * @param start - First source character of the numeric primary
 * @returns Finite numeric value and exclusive cursor, or undefined on invalid syntax
 */
export const readEqualityNumber = (
  source: string,
  start: number,
): Optional<EqualityLiteralRead> => {
  let index = start;
  const negative = source[index] === NUMERIC_NEGATIVE_SIGN;
  if (negative) {
    index++;
    while (index < source.length && source[index].trim() === EMPTY_STRING) index++;
  }
  const numberStart = index;
  const prefix = source[index + 1]?.toLowerCase();
  if (
    source[index] === DECIMAL_DIGIT_START &&
    (prefix === RADIX_HEX_PREFIX ||
      prefix === RADIX_OCTAL_PREFIX ||
      prefix === 'b')
  ) {
    const digits =
      prefix === RADIX_HEX_PREFIX
        ? HEXADECIMAL_DIGITS
        : prefix === RADIX_OCTAL_PREFIX
          ? '01234567'
          : '01';
    index += 2;
    const digitStart = index;
    while (
      index < source.length &&
      digits.includes(source[index].toLowerCase())
    )
      index++;
    if (index === digitStart) return;
  } else {
    if (source[index] === DECIMAL_DIGIT_START) {
      index++;
      if (
        source[index] >= DECIMAL_DIGIT_START &&
        source[index] <= DECIMAL_DIGIT_END
      )
        return;
    } else {
      while (
        source[index] >= DECIMAL_DIGIT_START &&
        source[index] <= DECIMAL_DIGIT_END
      )
        index++;
    }
    const integerEnd = index;
    if (source[index] === NUMERIC_DECIMAL_POINT) {
      index++;
      const decimalStart = index;
      while (
        source[index] >= DECIMAL_DIGIT_START &&
        source[index] <= DECIMAL_DIGIT_END
      )
        index++;
      if (integerEnd === numberStart && decimalStart === index) return;
    } else if (integerEnd === numberStart) return;
    if (source[index] === 'e' || source[index] === 'E') {
      index++;
      if (
        source[index] === '+' ||
        source[index] === NUMERIC_NEGATIVE_SIGN
      )
        index++;
      const exponentStart = index;
      while (
        source[index] >= DECIMAL_DIGIT_START &&
        source[index] <= DECIMAL_DIGIT_END
      )
        index++;
      if (exponentStart === index) return;
    }
  }
  const number = Number(source.slice(numberStart, index));
  if (!Number.isFinite(number)) return;
  return { value: negative ? -number : number, end: index };
};
