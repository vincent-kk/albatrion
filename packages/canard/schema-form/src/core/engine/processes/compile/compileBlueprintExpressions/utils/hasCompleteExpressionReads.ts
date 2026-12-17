import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import {
  REGULAR_EXPRESSION_GLOBAL_FLAG,
} from '@/schema-form/core/engine/processes/compile/constants/expressionSyntax';
import {
  SYNTAX_PLACEHOLDER_ZERO,
} from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/constants/expressionReadPattern';

import { replaceExpressionPaths } from '../../utils/expressions/replaceExpressionPaths';

/** Sentinel written for an extracted `@` until its static member chain is removed. */
const CONTEXT_READ = '\u0000';

/** Sentinel written for every extracted path other than `@`. */
const PATH_READ = '\u0001';

/** Global matcher for every PATH_READ sentinel still in the stripped expression. */
const PATH_READ_PATTERN = new RegExp(PATH_READ, REGULAR_EXPRESSION_GLOBAL_FLAG);

/** A single- or double-quoted string literal with escapes. */
const STRING_LITERAL = String.raw`"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'`;

/** A property name after a dot or optional chain. */
const NAME = String.raw`[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*`;

/** A string, keyword or numeric property key written directly in brackets. */
const KEY = String.raw`(?:${STRING_LITERAL}|true|false|null|undefined|(?:0[xX][\da-fA-F]+|0[bB][01]+|0[oO][0-7]+|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?))`;

/** Replace only extracted context references and their static member chains, skipping quoted text. */
const CONTEXT_OR_STRING = new RegExp(
  String.raw`${STRING_LITERAL}|\u0000(?:\s*(?:(?:\?\.|\.)\s*${NAME}|(?:\?\.\s*)?\[\s*${KEY}\s*\]))*`,
  'gu',
);

/** A `true`, `false`, `null` or `undefined` keyword literal. */
const KEYWORD_LITERAL = /\b(?:true|false|null|undefined)\b/g;

/** A call, increment or decrement, comment marker or assignment. */
const FORBIDDEN_EXPRESSION_SYNTAX =
  /(?:[\d.)]\s*\(|\+\+|--|\/\/|\/\*|[<>]{2,3}=|(^|[^=!<>])=([^=]|$))/;

/** Text made only of characters an admitted expression may keep after literal removal. */
const ALLOWED_EXPRESSION_CHARACTERS = /^[\s\d.()+\-*/%<>=!&|?:~]*$/;

/**
 * Admit literal/operator expressions with extracted paths and static context reads.
 * @param source - Authored expression, never executed by this proof
 * @returns False for calls, blocks, ambient names, comments, assignments or dynamic access
 */
export const hasCompleteExpressionReads = (source: string): boolean => {
  if (source.includes(CONTEXT_READ) || source.includes(PATH_READ)) return false;
  const expression = replaceExpressionPaths(source, (read) =>
    read === $.Context ? CONTEXT_READ : PATH_READ,
  )
    .replace(CONTEXT_OR_STRING, SYNTAX_PLACEHOLDER_ZERO)
    .replace(PATH_READ_PATTERN, SYNTAX_PLACEHOLDER_ZERO)
    .replace(KEYWORD_LITERAL, SYNTAX_PLACEHOLDER_ZERO);
  return (
    !FORBIDDEN_EXPRESSION_SYNTAX.test(expression) &&
    ALLOWED_EXPRESSION_CHARACTERS.test(expression)
  );
};
