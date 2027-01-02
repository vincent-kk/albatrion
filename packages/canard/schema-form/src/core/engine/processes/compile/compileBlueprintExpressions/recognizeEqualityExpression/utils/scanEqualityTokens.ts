import type { Optional } from '@aileron/declare';

import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import {
  EXPRESSION_CLOSE_PARENTHESIS,
  EXPRESSION_DOUBLE_QUOTE,
  EXPRESSION_PROPERTY_ACCESS_DOT,
  EXPRESSION_SINGLE_QUOTE,
} from '@/schema-form/core/engine/processes/compile/constants/expressionSyntax';
import {
  DECIMAL_DIGIT_END,
  DECIMAL_DIGIT_START,
} from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/recognizeEqualityExpression/constants/characterClasses';
import {
  EQUALITY_OPEN_PARENTHESIS,
  EQUALITY_OPERATOR_LOGICAL_OR,
  EQUALITY_OPERATOR_STRICT_EQUALS,
  EQUALITY_TOKEN_LITERAL,
  EQUALITY_TOKEN_REFERENCE,
} from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/recognizeEqualityExpression/constants/equalityTokens';
import {
  NUMERIC_DECIMAL_POINT,
  NUMERIC_NEGATIVE_SIGN,
} from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/recognizeEqualityExpression/constants/numberSyntax';

import { readEqualityNumber } from './readEqualityNumber';
import { readEqualityString } from './readEqualityString';
import type { EqualityToken } from './types';

/**
 * Scan every character of the substituted expression using a closed token set.
 * @param source - Compiler-identical dependency-array expression
 * @returns Tokens or undefined if any character cannot participate in the grammar
 */
export const scanEqualityTokens = (
  source: string,
): Optional<EqualityToken[]> => {
  const tokens: EqualityToken[] = [];
  let index = 0;
  while (index < source.length) {
    const character = source[index];
    if (character.trim() === EMPTY_STRING) {
      index++;
      continue;
    }
    if (source.startsWith('dependencies[0]', index)) {
      index += 15;
      if (
        source[index] === EXPRESSION_PROPERTY_ACCESS_DOT ||
        source[index] === '[' ||
        source[index] === EQUALITY_OPEN_PARENTHESIS
      )
        return;
      tokens.push({ kind: EQUALITY_TOKEN_REFERENCE });
    } else if (source.startsWith(EQUALITY_OPERATOR_STRICT_EQUALS, index)) {
      tokens.push({ kind: EQUALITY_OPERATOR_STRICT_EQUALS });
      index += 3;
    } else if (source.startsWith(EQUALITY_OPERATOR_LOGICAL_OR, index)) {
      tokens.push({ kind: EQUALITY_OPERATOR_LOGICAL_OR });
      index += 2;
    } else if (
      character === EQUALITY_OPEN_PARENTHESIS ||
      character === EXPRESSION_CLOSE_PARENTHESIS
    ) {
      tokens.push({ kind: character });
      index++;
    } else if (
      character === EXPRESSION_SINGLE_QUOTE ||
      character === EXPRESSION_DOUBLE_QUOTE
    ) {
      const literal = readEqualityString(source, index);
      if (!literal) return;
      tokens.push({ kind: EQUALITY_TOKEN_LITERAL, value: literal.value });
      index = literal.end;
    } else if (
      character === NUMERIC_NEGATIVE_SIGN ||
      character === NUMERIC_DECIMAL_POINT ||
      (character >= DECIMAL_DIGIT_START && character <= DECIMAL_DIGIT_END)
    ) {
      const literal = readEqualityNumber(source, index);
      if (!literal) return;
      tokens.push({ kind: EQUALITY_TOKEN_LITERAL, value: literal.value });
      index = literal.end;
    } else if (source.startsWith('true', index)) {
      tokens.push({ kind: EQUALITY_TOKEN_LITERAL, value: true });
      index += 4;
    } else if (source.startsWith('false', index)) {
      tokens.push({ kind: EQUALITY_TOKEN_LITERAL, value: false });
      index += 5;
    } else if (source.startsWith('null', index)) {
      tokens.push({ kind: EQUALITY_TOKEN_LITERAL, value: null });
      index += 4;
    } else return;
  }
  return tokens;
};
