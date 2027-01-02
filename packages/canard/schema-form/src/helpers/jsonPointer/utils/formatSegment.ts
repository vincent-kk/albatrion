import { escapeSegment } from '@winglet/json/pointer-escape';

import {
  ESCAPED_CONTEXT_SEGMENT,
  ESCAPED_CURRENT_SEGMENT,
  ESCAPED_PARENT_SEGMENT,
  ESCAPED_WILDCARD_SEGMENT,
} from '@/schema-form/constants/pointerEscape';

import { JSONPointer as $ } from '../constants/JSONPointer';

/**
 * Encode a decoded name as one address segment.
 * @param name - Decoded property name; any string is valid.
 * @returns The name with `~` and `/` escaped. Exactly `*`, `..`, `.` and `@` become their percent spellings so they are not read as operators; ordinary names, including percent-containing ones, are otherwise unchanged.
 */
export const formatSegment = (name: string): string => {
  switch (name) {
    case $.Wildcard:
      return ESCAPED_WILDCARD_SEGMENT;
    case $.Parent:
      return ESCAPED_PARENT_SEGMENT;
    case $.Current:
      return ESCAPED_CURRENT_SEGMENT;
    case $.Context:
      return ESCAPED_CONTEXT_SEGMENT;
    default:
      return escapeSegment(name);
  }
};
