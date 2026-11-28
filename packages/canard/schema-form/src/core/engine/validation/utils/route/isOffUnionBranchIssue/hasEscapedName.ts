import { formatSegment } from '@/schema-form/helpers/jsonPointer';

/** Keywords whose argument is an authored name, the only arguments that hold escape sequences. */
const NAME_KEYWORDS = [
  'properties',
  'patternProperties',
  'dependentSchemas',
  'dependencies',
];

/**
 * Report whether a position path names a property through a key whose written form holds an
 * escape sequence (`~` or `%`). Such a location is kept without readings, so that no issue
 * needs a search over every object that holds the path before that key.
 * @param position - Decoded position segments: the location without its failing keyword.
 * @returns True when a segment after a name keyword is written with an escape sequence.
 */
export const hasEscapedName = (position: readonly string[]): boolean => {
  for (let key = 1; key < position.length; key++)
    if (
      NAME_KEYWORDS.includes(position[key - 1]) &&
      /[~%]/.test(formatSegment(position[key]))
    )
      return true;
  return false;
};
