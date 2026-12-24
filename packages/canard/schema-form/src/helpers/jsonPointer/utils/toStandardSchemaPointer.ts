import {
  ESCAPED_CONTEXT_SEGMENT,
  ESCAPED_CURRENT_SEGMENT,
  ESCAPED_WILDCARD_SEGMENT,
  PERCENT_ESCAPE_PREFIX,
} from '@/schema-form/constants/pointerEscape';

import { JSONPointer as $ } from '../constants/JSONPointer';
import { stripFragment } from './stripFragment';

/**
 * Convert canonical form schema addresses to the validator's RFC 6901 contract.
 * @param schemaPath - Authored schema address whose reserved names use form escapes.
 * @returns A fragment-free pointer preserving ordinary percent names and ~ escapes.
 */
export const toStandardSchemaPointer = (schemaPath: string): string => {
  const pointer = stripFragment(schemaPath);
  if (!pointer.includes(PERCENT_ESCAPE_PREFIX)) return pointer;
  return pointer.replace(
    /\/(%2A|%2E%2E|%2E|%40)(?=\/|$)/g,
    (_, token: string) =>
      $.Separator +
      (token === ESCAPED_WILDCARD_SEGMENT
        ? $.Wildcard
        : token === ESCAPED_CONTEXT_SEGMENT
          ? $.Context
          : token === ESCAPED_CURRENT_SEGMENT
            ? $.Current
            : $.Parent),
  );
};
