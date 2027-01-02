import type { PointerSegment } from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_ITEMS,
  SCHEMA_KEYWORD_PREFIX_ITEMS,
  SCHEMA_KEYWORD_PROPERTIES,
  SCHEMA_KEYWORD_THEN,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

/**
 * Count the fields and rows that a path through a schema enters.
 * @param segments - The rest of an authored address, from a schema on.
 */
export function countLevels(segments: readonly PointerSegment[]): number {
  let levels = 0;
  // A name or an index follows every keyword but `then`, `else` and `items`, and can spell like a keyword itself.
  for (let at = 0; at < segments.length; at++) {
    const keyword = segments[at];
    if (keyword === SCHEMA_KEYWORD_THEN || keyword === SCHEMA_KEYWORD_ELSE)
      continue;
    if (keyword === SCHEMA_KEYWORD_ITEMS) {
      levels++;
      continue;
    }
    if (
      keyword === SCHEMA_KEYWORD_PROPERTIES ||
      keyword === SCHEMA_KEYWORD_PREFIX_ITEMS
    )
      levels++;
    at++;
  }
  return levels;
}
