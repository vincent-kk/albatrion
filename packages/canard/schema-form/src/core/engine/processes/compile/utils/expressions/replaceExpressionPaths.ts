import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import {
  CLOSE_BRACE,
  EMPTY_STRING,
  OPEN_BRACE,
} from '@/schema-form/constants/textDelimiters';
import {
  EXPRESSION_ASTERISK,
  EXPRESSION_BACKSLASH,
  EXPRESSION_BACKTICK,
  EXPRESSION_DOUBLE_QUOTE,
  EXPRESSION_PROPERTY_ACCESS_DOT,
  EXPRESSION_SINGLE_QUOTE,
  EXPRESSION_SLASH,
} from '@/schema-form/core/engine/processes/compile/constants/expressionSyntax';

import { readSlashToken } from './readSlashToken';
import { JSON_POINTER_PATH_STICKY_REGEX } from './regex';

/** A character that ends a value, so a following slash divides. */
const VALUE_END = /[\w$)\]}]/;

/** Whitespace keeps the previous token's value state. */
const WHITESPACE = /\s/;

/** ASCII identifier flags: 1 permits continuation and 2 permits a first character. */
const IDENTIFIER_FLAGS = Uint8Array.from({ length: 128 }, (_, code) =>
  code === 36 || code === 95 || (code >= 65 && code <= 90) || (code >= 97 && code <= 122)
    ? 3
    : code >= 48 && code <= 57 ? 1 : 0,
);
/** Keywords that leave the following token in an operand or statement position. */
const REGEXP_PREFIX_KEYWORD =
  /^(?:return|throw|typeof|case|in|of|void|delete|await|yield|else|do)$/;

/**
 * Replace paths in code only, skipping strings, template text, comments and regular expression literals.
 * @param expression - Authored expression text
 * @param replace - Called once per code path in source order; its result replaces the path
 * @returns The expression with code paths replaced; non-code text is copied unchanged
 */
export const replaceExpressionPaths = (
  expression: string,
  replace: (path: string) => string,
): string => {
  const braces: number[] = [];
  let output = EMPTY_STRING;
  let copied = 0;
  let quote = EMPTY_STRING;
  let isAfterValue = false;
  for (let index = 0; index < expression.length; index++) {
    const char = expression[index];
    if (quote) {
      if (char === EXPRESSION_BACKSLASH) index++;
      else if (char === quote) {
        quote = EMPTY_STRING;
        isAfterValue = true;
      } else if (
        quote === EXPRESSION_BACKTICK &&
        char === '$' &&
        expression[index + 1] === OPEN_BRACE
      ) {
        braces.push(0);
        quote = EMPTY_STRING;
        isAfterValue = false;
        index++;
      }
      continue;
    }
    if (
      char === EXPRESSION_DOUBLE_QUOTE ||
      char === EXPRESSION_SINGLE_QUOTE ||
      char === EXPRESSION_BACKTICK
    )
      quote = char;
    else if (braces.length && char === OPEN_BRACE) {
      braces[braces.length - 1]++;
      isAfterValue = false;
    } else if (
      braces.length &&
      char === CLOSE_BRACE &&
      braces[braces.length - 1] === 0
    ) {
      braces.pop();
      quote = EXPRESSION_BACKTICK;
    } else {
      let path: string | undefined;
      if (char === EXPRESSION_SLASH) {
        const token = readSlashToken(expression, index, isAfterValue);
        if (typeof token === 'string') path = token;
        else if (token >= 0) {
          const next = expression[index + 1];
          if (next !== EXPRESSION_SLASH && next !== EXPRESSION_ASTERISK)
            isAfterValue = true;
          index = token - 1;
          continue;
        }
      }
      if (
        char === $.Fragment ||
        char === $.Current ||
        char === $.Separator ||
        char === $.Context
      ) {
        if (path === undefined) {
          JSON_POINTER_PATH_STICKY_REGEX.lastIndex = index;
          path = JSON_POINTER_PATH_STICKY_REGEX.exec(expression)?.[0];
        }
        if (path !== undefined) {
          const text = braces.length ? cutAtOpenBrace(path) : path;
          output += expression.slice(copied, index) + replace(text);
          copied = index + text.length;
          index = copied - 1;
          isAfterValue = true;
          continue;
        }
      }
      if (braces.length && char === CLOSE_BRACE) braces[braces.length - 1]--;
      if (!WHITESPACE.test(char)) {
        if (IDENTIFIER_FLAGS[expression.charCodeAt(index)] & 2) {
          const start = index;
          while (
            IDENTIFIER_FLAGS[expression.charCodeAt(index + 1)] & 1
          )
            index++;
          isAfterValue = !REGEXP_PREFIX_KEYWORD.test(
            expression.slice(start, index + 1),
          );
          if (!isAfterValue) {
            let previous = start - 1;
            while (previous >= 0 && WHITESPACE.test(expression[previous]))
              previous--;
            isAfterValue = expression[previous] === EXPRESSION_PROPERTY_ACCESS_DOT;
          }
        } else isAfterValue = VALUE_END.test(char);
      }
    }
  }
  return copied ? output + expression.slice(copied) : expression;
};

/**
 * Cut a path read inside a template placeholder at the first `}` it did not open, which closes an enclosing brace.
 * @param path - Path match starting in placeholder code
 * @returns The path up to that brace, or the whole path when every `}` closes a `{` of its own
 */
const cutAtOpenBrace = (path: string): string => {
  let depth = 0;
  for (let index = 0; index < path.length; index++)
    if (path[index] === OPEN_BRACE) depth++;
    else if (path[index] === CLOSE_BRACE && depth-- === 0) return path.slice(0, index);
  return path;
};
