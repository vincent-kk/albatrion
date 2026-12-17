import { filter as filterArray } from '@winglet/common-utils/array';
import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { Optional } from '@aileron/declare';

import {
  SCHEMA_TYPE_BOOLEAN,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_NUMBER,
  SCHEMA_TYPE_STRING,
} from '@/schema-form/constants/jsonSchemaTypes';
import {
  SCHEMA_KEYWORD_CONST,
  SCHEMA_KEYWORD_ENUM,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type {
  BlueprintSchema,
  SchemaTypeName,
} from '../../../../../structures/blueprint';

/** Authored failure detail held until the whole address has been checked. */
export interface UnusableLiteral {
  /** Location where kind inference found the unusable pool. */
  schemaPath: string;
  /** Reason the pool cannot infer an accepted kind. */
  guidance: string;
}

/**
 * Infer branchless primitive/null kinds from authored const and enum literals.
 * @param parts - The slot's static conjunction, in authored order
 * @param schemaPath - Slot location for a mixed or non-primitive literal error
 * @param recordUnusable - Optional sink for an unusable pool's authored diagnostic
 * @returns Ordered literal kinds, or undefined when the pool supplies none
 */
export const inferLiteralTypes = (
  parts: readonly { schema: BlueprintSchema; schemaPath: string }[],
  schemaPath: string,
  recordUnusable?: (failure: UnusableLiteral) => void,
): Optional<readonly SchemaTypeName[]> => {
  /** Preserve the diagnostic without refusing an independently typed address. */
  const noKind = (schemaPath: string, guidance: string) => {
    recordUnusable?.({ schemaPath, guidance });
    return undefined;
  };
  const values: unknown[] = [];
  let hasLiteral = false;
  for (const part of parts) {
    if (typeof part.schema === 'boolean') continue;
    if (hasOwnProperty(part.schema, SCHEMA_KEYWORD_CONST)) {
      values.push(part.schema.const);
      hasLiteral = true;
    }
    if (hasOwnProperty(part.schema, SCHEMA_KEYWORD_ENUM)) {
      hasLiteral = true;
      if (!isArray(part.schema.enum))
        return noKind(
          part.schemaPath,
          'Specify type explicitly for an invalid enum literal.',
        );
      values.push(...part.schema.enum);
    }
  }
  if (!hasLiteral) return undefined;
  const types: SchemaTypeName[] = [];
  for (const value of values) {
    const type = value === null ? SCHEMA_TYPE_NULL : typeof value;
    if (
      type !== SCHEMA_TYPE_STRING &&
      type !== SCHEMA_TYPE_NUMBER &&
      type !== SCHEMA_TYPE_BOOLEAN &&
      type !== SCHEMA_TYPE_NULL
    )
      return noKind(
        schemaPath,
        'Specify type explicitly for an object or array literal.',
      );
    if (!types.includes(type)) types.push(type);
  }
  if (
    filterArray(types, (type) => type !== SCHEMA_TYPE_NULL).length === 1 &&
    types.length > 0
  )
    return types;
  if (types.length === 1 && types[0] === SCHEMA_TYPE_NULL) return types;
  return noKind(
    schemaPath,
    'Specify type explicitly for mixed or empty literals.',
  );
};
