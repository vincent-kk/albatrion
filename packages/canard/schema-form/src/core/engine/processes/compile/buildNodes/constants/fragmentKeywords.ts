import { ALTERNATIVE_RANKS } from '@/schema-form/core/engine/foundations/constants/alternativeRanks';
import {
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_THEN,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

/** Keyword ranks form the authored total order, independent of object insertion order. */
export const FRAGMENT_KEYWORDS = [
  [SCHEMA_KEYWORD_ALL_OF, 1],
  [SCHEMA_KEYWORD_THEN, 2],
  [SCHEMA_KEYWORD_ELSE, 2],
  [SCHEMA_KEYWORD_ONE_OF, ALTERNATIVE_RANKS[0]],
  [SCHEMA_KEYWORD_ANY_OF, ALTERNATIVE_RANKS[1]],
] as const;
