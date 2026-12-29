import { isArray } from '@winglet/common-utils/filter';

import {
  SCHEMA_KEYWORD_ITEMS,
  SCHEMA_KEYWORD_PREFIX_ITEMS,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

/**
 * Tell the keyword in which a list writes the places of its tuple.
 * @param settings - The settings of the list.
 */
export const readTupleKeyword = (
  settings: Readonly<Record<string, unknown>>,
): typeof SCHEMA_KEYWORD_ITEMS | typeof SCHEMA_KEYWORD_PREFIX_ITEMS =>
  isArray(settings.items) ? SCHEMA_KEYWORD_ITEMS : SCHEMA_KEYWORD_PREFIX_ITEMS;
