import {
  EXPRESSION_BACKSLASH,
  EXPRESSION_SLASH,
} from '@/schema-form/core/engine/processes/compile/constants/expressionSyntax';

/** Two operands cannot be adjacent. The word operators can follow a path. */
const ADJACENT_OPERAND =
  /\s+(?!(?:in|instanceof|of)(?![$\p{ID_Continue}]))[$_\p{ID_Start}\d"'`]/uy;

/** A complete quoted operand may contain escapes and brackets of its own. */
const QUOTED_OPERAND = /(["'`])(?:\\.|(?!\1)[^\\\r\n\u2028\u2029])*\1/y;

/** A regular expression literal ends before any JavaScript line terminator. */
const LINE_TERMINATOR = /[\r\n\u2028\u2029]/;

/** Evidence for choosing between a path and a closed regular expression. */
interface PatternBody {
  /** Index of the unescaped closing slash outside a character class. */
  readonly closingIndex: number;
  /** Whether the body contains a character class. */
  readonly hasClass: boolean;
  /** Whether the path interpretation is already impossible. */
  readonly isPatternRequired: boolean;
}

/**
 * Scan one line for a closing slash while the path and pattern readings compete.
 * @param expression - Authored expression text
 * @param index - Position of the opening slash
 * @param pathEnd - Exclusive end of the candidate path, or -1 if none matched
 * @returns The closed body and its syntax, or undefined if no pattern can close here
 */
export const scanPatternBody = (
  expression: string,
  index: number,
  pathEnd: number,
): PatternBody | undefined => {
  let isInClass = false;
  let hasClass = false;
  let isPatternRequired = pathEnd < 0;
  for (
    let closingIndex = index + 1;
    closingIndex < expression.length;
    closingIndex++
  ) {
    const character = expression[closingIndex];
    if (!isPatternRequired && closingIndex === pathEnd && !isInClass) {
      if (character === ')' || character === ']' || character === '}') return;
      ADJACENT_OPERAND.lastIndex = closingIndex;
      isPatternRequired = ADJACENT_OPERAND.test(expression);
    }
    if (!isPatternRequired && closingIndex > pathEnd) {
      QUOTED_OPERAND.lastIndex = closingIndex;
      if (QUOTED_OPERAND.test(expression)) {
        closingIndex = QUOTED_OPERAND.lastIndex - 1;
        continue;
      }
    }
    if (LINE_TERMINATOR.test(character)) return;
    if (character === EXPRESSION_BACKSLASH) {
      if (LINE_TERMINATOR.test(expression[closingIndex + 1])) return;
      isPatternRequired = true;
      closingIndex++;
    } else if (character === '[') {
      hasClass = true;
      isInClass = true;
    } else if (character === ']') isInClass = false;
    else if (character === EXPRESSION_SLASH && !isInClass)
      return { closingIndex, hasClass, isPatternRequired };
  }
  return undefined;
};
