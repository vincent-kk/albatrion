import {
  JSONPointer as $,
  formatSegment,
} from '@/schema-form/helpers/jsonPointer';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

/**
 * Key decoded location segments so that two segment lists get the same key exactly when they are equal.
 * @param segments - Decoded segments.
 * @param start - Index of the first segment keyed.
 * @param end - Index after the last segment keyed.
 * @returns The segments formatted and joined by `/`; the empty string for none.
 */
export const toRestKey = (
  segments: readonly string[],
  start = 0,
  end = segments.length,
): string => {
  let key = EMPTY_STRING;
  for (let index = start; index < end; index++)
    key +=
      (index > start ? $.Separator : $.Root) + formatSegment(segments[index]);
  return key;
};
