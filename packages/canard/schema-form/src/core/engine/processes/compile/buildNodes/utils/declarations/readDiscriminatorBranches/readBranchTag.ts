import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { Optional } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  EMPTY_INTERSECTION,
  intersectEnum,
} from '@/schema-form/helpers/schemaIntersection';
import {
  SCHEMA_KEYWORD_CONST,
  SCHEMA_KEYWORD_PROPERTIES,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { AnalysisContext } from '../../../../types/analysis';
import type { BlueprintSchema } from '../../../../../../structures/blueprint';
import { intersectAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import { readAllowedTypes } from '../../../../utils/allowedTypes/readAllowedTypes';
import { readSchemaObject } from '../../../../utils/analyze/readSchemaObject';
import { inferAllowedTypes } from '../../nodeTypes/inferAllowedTypes';
import { collectStaticSchemas } from '../../references/collectStaticSchemas';

/**
 * Read the tag values one branch accepts, from the `const` and `enum` of its tag property.
 * @param context - Authored references and diagnostic collector
 * @param parts - The branch's static conjunction
 * @param propertyName - Name of the tag property
 * @returns The values every part accepts, with the kinds of the tag; undefined when the branch names no value
 */
export const readBranchTag = (
  context: AnalysisContext,
  parts: ReturnType<typeof collectStaticSchemas>,
  propertyName: string,
):
  | {
      values: readonly unknown[];
      tagTypes: ReturnType<typeof readAllowedTypes>;
    }
  | undefined => {
  let values: Optional<readonly unknown[]>;
  let tagTypes: ReturnType<typeof readAllowedTypes>;
  const tagProperties: { schema: BlueprintSchema; schemaPath: string }[] =
    [];
  for (const part of parts) {
    const property = readSchemaObject(part.schema).properties?.[
      propertyName
    ];
    if (property === undefined) continue;
    const propertyPath = appendSegment(
      appendSegment(part.schemaPath, SCHEMA_KEYWORD_PROPERTIES),
      propertyName,
    );
    tagProperties.push({ schema: property, schemaPath: propertyPath });
    for (const tag of collectStaticSchemas(
      context,
      property,
      propertyPath,
    )) {
      const record = readSchemaObject(tag.schema);
      const restrictions = [
        record.enum,
        hasOwnProperty(record, SCHEMA_KEYWORD_CONST) ? [record.const] : undefined,
      ];
      for (const restriction of restrictions) {
        if (!isArray(restriction)) continue;
        const intersection = intersectEnum(values, restriction, true);
        values = intersection === EMPTY_INTERSECTION ? [] : intersection;
      }
    }
  }
  if (values === undefined) return undefined;
  for (const property of tagProperties) {
    if (values.length) {
      tagTypes = intersectAllowedTypes(
        tagTypes,
        inferAllowedTypes(context, property.schema, property.schemaPath),
      );
    } else {
      for (const tag of collectStaticSchemas(
        context,
        property.schema,
        property.schemaPath,
      ))
        tagTypes = intersectAllowedTypes(
          tagTypes,
          readAllowedTypes(tag.schema, tag.schemaPath, context.options),
        );
    }
  }
  return { values, tagTypes };
};
