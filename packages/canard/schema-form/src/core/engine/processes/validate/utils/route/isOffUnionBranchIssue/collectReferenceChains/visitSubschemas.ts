import { isArray } from '@winglet/common-utils/filter';

import type { Fn } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import {
  SCHEMA_LIST_KEYWORDS,
  SCHEMA_MAP_KEYWORDS,
  SCHEMA_SINGLE_KEYWORDS,
} from '../../../../../../foundations/constants/schemaKeywords';
import type { BlueprintSchema } from '../../../../../../structures/blueprint';

/**
 * Visit the direct value of every schema-bearing keyword of one schema object: single keywords, then lists, then maps.
 * @param schema - Schema object to read.
 * @param pointer - Canonical pointer of that object.
 * @param visit - Receives each value, which need not be a schema, with its pointer and the keyword that holds it.
 */
export const visitSubschemas = (
  schema: Exclude<BlueprintSchema, boolean>,
  pointer: string,
  visit: Fn<[child: unknown, path: string, keyword: string]>,
): void => {
  for (const keyword of SCHEMA_SINGLE_KEYWORDS) {
    const value: unknown = schema[keyword];
    const path = appendSegment(pointer, keyword);
    if (isArray(value))
      value.forEach((child, index) =>
        visit(child, appendSegment(path, index), keyword),
      );
    else visit(value, path, keyword);
  }
  for (const keyword of SCHEMA_LIST_KEYWORDS) {
    const value: unknown = schema[keyword];
    if (isArray(value))
      value.forEach((child, index) =>
        visit(
          child,
          appendSegment(appendSegment(pointer, keyword), index),
          keyword,
        ),
      );
  }
  for (const keyword of SCHEMA_MAP_KEYWORDS) {
    const value: unknown = schema[keyword];
    if (value && typeof value === 'object' && !isArray(value))
      for (const [name, child] of Object.entries(value))
        visit(
          child,
          appendSegment(appendSegment(pointer, keyword), name),
          keyword,
        );
  }
};
