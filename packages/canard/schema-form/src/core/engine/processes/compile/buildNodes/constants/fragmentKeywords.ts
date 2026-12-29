import {
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_THEN,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

/** Ranks of the keywords whose pieces are alternatives, in the order they are examined. */
export const ALTERNATIVE_RANKS: readonly number[] = [3, 4];

/** Keyword ranks form the authored total order, independent of object insertion order. */
export const FRAGMENT_KEYWORDS = [
  [SCHEMA_KEYWORD_ALL_OF, 1],
  [SCHEMA_KEYWORD_THEN, 2],
  [SCHEMA_KEYWORD_ELSE, 2],
  [SCHEMA_KEYWORD_ONE_OF, ALTERNATIVE_RANKS[0]],
  [SCHEMA_KEYWORD_ANY_OF, ALTERNATIVE_RANKS[1]],
] as const;
