import { CLOSE_BRACE, OPEN_BRACE } from '@/schema-form/constants/textDelimiters';

import {
  EXPRESSION_CLOSE_PARENTHESIS,
} from '@/schema-form/core/engine/processes/compile/constants/expressionSyntax';

import { wrapReturnStatements } from './wrapReturnStatements';

/**
 * Build a function body without evaluating the expression.
 * @param expression - Processed expression with dependency references.
 * @param coerceToBoolean - Whether returned values require boolean coercion.
 * @returns Body for a dependency-array function.
 */
export const getFunctionBody = (
  expression: string,
  coerceToBoolean: boolean,
): string => {
  if (expression.startsWith(OPEN_BRACE) && expression.endsWith(CLOSE_BRACE)) {
    const functionBody = expression.slice(1, -1).trim();
    if (coerceToBoolean) return wrapReturnStatements(functionBody);
    return functionBody;
  }
  return coerceToBoolean
    ? 'return !!(' + expression + EXPRESSION_CLOSE_PARENTHESIS
    : 'return ' + expression;
};
