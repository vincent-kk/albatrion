import type { Optional } from '@aileron/declare';

import {
  EXPRESSION_CLOSE_PARENTHESIS,
} from '@/schema-form/core/engine/processes/compile/constants/expressionSyntax';
import {
  EQUALITY_OPEN_PARENTHESIS,
  EQUALITY_OPERATOR_LOGICAL_OR,
  EQUALITY_OPERATOR_STRICT_EQUALS,
  EQUALITY_TOKEN_LITERAL,
  EQUALITY_TOKEN_REFERENCE,
} from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/recognizeEqualityExpression/constants/equalityTokens';

import type { EqualityToken, EqualityTree } from './types';

/**
 * Build an iterative precedence tree: equality binds more tightly than logical OR.
 * @param tokens - Closed scanner output, including explicit parentheses
 * @returns One complete tree or undefined for malformed operand/operator order
 */
export const parseEqualityTree = (
  tokens: readonly EqualityToken[],
): Optional<EqualityTree> => {
  const values: EqualityTree[] = [];
  const operators: ('===' | '||' | '(')[] = [];
  let expectsPrimary = true;
  for (const token of tokens) {
    if (
      token.kind === EQUALITY_TOKEN_REFERENCE ||
      token.kind === EQUALITY_TOKEN_LITERAL
    ) {
      if (!expectsPrimary) return;
      values.push(token);
      expectsPrimary = false;
    } else if (token.kind === EQUALITY_OPEN_PARENTHESIS) {
      if (!expectsPrimary) return;
      operators.push(EQUALITY_OPEN_PARENTHESIS);
    } else {
      if (expectsPrimary) return;
      while (
        operators.length &&
        operators[operators.length - 1] !== EQUALITY_OPEN_PARENTHESIS &&
        (token.kind === EXPRESSION_CLOSE_PARENTHESIS ||
          token.kind === EQUALITY_OPERATOR_LOGICAL_OR ||
          operators[operators.length - 1] === EQUALITY_OPERATOR_STRICT_EQUALS)
      ) {
        const operator = operators.pop()!;
        const right = values.pop();
        const left = values.pop();
        if (!left || !right || operator === EQUALITY_OPEN_PARENTHESIS) return;
        values.push({ kind: operator, left, right });
      }
      if (token.kind === EXPRESSION_CLOSE_PARENTHESIS) {
        if (operators.pop() !== EQUALITY_OPEN_PARENTHESIS) return;
      } else {
        operators.push(token.kind);
        expectsPrimary = true;
      }
    }
  }
  if (expectsPrimary) return;
  while (operators.length) {
    const operator = operators.pop()!;
    const right = values.pop();
    const left = values.pop();
    if (operator === EQUALITY_OPEN_PARENTHESIS || !left || !right) return;
    values.push({ kind: operator, left, right });
  }
  return values.length === 1 ? values[0] : undefined;
};
