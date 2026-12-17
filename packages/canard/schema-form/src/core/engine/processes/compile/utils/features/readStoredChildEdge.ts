import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  SCHEMA_KEYWORD_ADDITIONAL_ITEMS,
  SCHEMA_KEYWORD_ITEMS,
  SCHEMA_KEYWORD_PREFIX_ITEMS,
  SCHEMA_KEYWORD_PROPERTIES,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

/** Authored location of a structural child, relative to its owner. */
interface StoredChildEdge {
  /** Schema found at the structural keyword. */
  readonly schema: unknown;
  /** Keyword introducing the addressed child. */
  readonly keyword: string;
  /** Property or tuple key when the keyword is indexed. */
  readonly key?: string | number;
}

/**
 * Read one declaration's own typed child edge.
 * @param schema - Authored schema of the prospective owner.
 * @param part - Literal property key or zero-based array position.
 * @returns Authored child edge, including an explicit boolean schema.
 */
export function readStoredChildEdge(
  schema: Readonly<Record<string, unknown>>,
  part: string | number,
): StoredChildEdge | undefined {
  if (typeof part === 'string') {
    const { properties } = schema;
    if (isPlainObject(properties) && hasOwnProperty(properties, part))
      return { schema: properties[part], keyword: SCHEMA_KEYWORD_PROPERTIES, key: part };
    return;
  }
  const legacy = schema.prefixItems === undefined && isArray(schema.items);
  const prefix = legacy ? schema.items : schema.prefixItems;
  if (isArray(prefix) && part < prefix.length)
    return part in prefix
      ? {
          schema: prefix[part],
          keyword: legacy ? SCHEMA_KEYWORD_ITEMS : SCHEMA_KEYWORD_PREFIX_ITEMS,
          key: part,
        }
      : undefined;
  const keyword = legacy ? SCHEMA_KEYWORD_ADDITIONAL_ITEMS : SCHEMA_KEYWORD_ITEMS;
  const tail = schema[keyword];
  return isPlainObject(tail) ? { schema: tail, keyword } : undefined;
}
