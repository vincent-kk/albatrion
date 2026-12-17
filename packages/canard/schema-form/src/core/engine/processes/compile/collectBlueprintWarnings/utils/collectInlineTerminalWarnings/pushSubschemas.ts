import { isArray } from '@winglet/common-utils/filter';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_THEN,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import {
  SCHEMA_LIST_KEYWORDS,
  SCHEMA_MAP_KEYWORDS,
  SCHEMA_SINGLE_KEYWORDS,
} from '../../../../../foundations/constants/schemaKeywords';
import type { BlueprintSchema } from '../../../../../structures/blueprint';
import type { readSchemaObject } from '../../../utils/analyze/readSchemaObject';

/** Composition lists whose fragments can vote at their host's address. */
const SAME_ADDRESS_LISTS = new Set([SCHEMA_KEYWORD_ALL_OF, SCHEMA_KEYWORD_ONE_OF, SCHEMA_KEYWORD_ANY_OF]);

/** A schema position waiting to be inspected. */
export interface SchemaPosition {
  /** Authored schema at the position. */
  schema: BlueprintSchema;
  /** Its location. */
  schemaPath: string;
  /** Whether it describes the terminal's own address. */
  isRoot: boolean;
  /** Schema objects on the way to it, which end a cycle. */
  ancestors: object[];
}

/**
 * Add every schema position directly below one schema object.
 * @param pending - Positions still to inspect; receives the new ones
 * @param entry - Position of the object
 * @param record - The object's keywords
 * @param ancestors - Schema objects on the way to the new positions, the object included
 */
export const pushSubschemas = (
  pending: SchemaPosition[],
  entry: SchemaPosition,
  record: ReturnType<typeof readSchemaObject>,
  ancestors: object[],
): void => {
  /* eslint-disable @typescript-eslint/consistent-type-assertions -- Map-keyword children are unvalidated authored values the warning walk reads as schemas; a guard would change which values it visits. */
  for (const keyword of SCHEMA_MAP_KEYWORDS)
    if (record[keyword] && typeof record[keyword] === 'object')
      for (const [name, child] of Object.entries(record[keyword]))
        pending.push({
          schema: child as BlueprintSchema,
          schemaPath: appendSegment(
            appendSegment(entry.schemaPath, keyword),
            name,
          ),
          isRoot: false,
          ancestors,
        });
  /* eslint-enable @typescript-eslint/consistent-type-assertions */
  for (const keyword of SCHEMA_LIST_KEYWORDS) {
    if (isArray(record[keyword])) {
      const keywordSchemas = record[keyword];
      for (
        let index = 0, count = keywordSchemas.length;
        index < count;
        index++
      ) {
        if (!(index in keywordSchemas)) continue;
        const child: BlueprintSchema = keywordSchemas[index];

        pending.push({
          schema: child,
          schemaPath: appendSegment(
            appendSegment(entry.schemaPath, keyword),
            index,
          ),
          isRoot: entry.isRoot && SAME_ADDRESS_LISTS.has(keyword),
          ancestors,
        });
      }
    }
  }
  for (const keyword of SCHEMA_SINGLE_KEYWORDS) {
    const child = record[keyword];

    if (isArray(child)) {
      for (let index = 0, count = child.length; index < count; index++) {
        if (!(index in child)) continue;
        const item: BlueprintSchema = child[index];

        pending.push({
          schema: item,
          schemaPath: appendSegment(
            appendSegment(entry.schemaPath, keyword),
            index,
          ),
          isRoot: false,
          ancestors,
        });
      }
    } else {
      if (typeof child === 'boolean' || (child && typeof child === 'object'))
        pending.push({
          schema: child,
          schemaPath: appendSegment(entry.schemaPath, keyword),
          isRoot: entry.isRoot && (keyword === SCHEMA_KEYWORD_THEN || keyword === SCHEMA_KEYWORD_ELSE),
          ancestors,
        });
    }
  }
};
