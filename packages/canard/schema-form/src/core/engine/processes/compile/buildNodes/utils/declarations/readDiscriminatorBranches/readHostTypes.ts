import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_KEYWORD_PROPERTIES,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { AnalysisContext } from '../../../../types/analysis';
import { intersectAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import { readAllowedTypes } from '../../../../utils/allowedTypes/readAllowedTypes';
import { readSchemaObject } from '../../../../utils/analyze/readSchemaObject';
import { collectStaticSchemas } from '../../references/collectStaticSchemas';

/**
 * Read which kinds a discriminated object and its tag property admit, over the parts that always apply.
 * @param context - Authored references and diagnostic collector
 * @param hostParts - The host's static conjunction
 * @param propertyName - Name of the tag property
 * @returns The kinds of the host and of the tag; undefined where nothing restricts them
 */
export const readHostTypes = (
  context: AnalysisContext,
  hostParts: ReturnType<typeof collectStaticSchemas>,
  propertyName: string,
): {
  hostTypes: ReturnType<typeof readAllowedTypes>;
  hostTagTypes: ReturnType<typeof readAllowedTypes>;
} => {
  let hostTypes: ReturnType<typeof readAllowedTypes>;
  let hostTagTypes: ReturnType<typeof readAllowedTypes>;
  for (const part of hostParts) {
    hostTypes = intersectAllowedTypes(
      hostTypes,
      readAllowedTypes(part.schema, part.schemaPath, context.options),
    );
    const property = readSchemaObject(part.schema).properties?.[propertyName];
    if (property === undefined) continue;
    const propertyPath = appendSegment(
      appendSegment(part.schemaPath, SCHEMA_KEYWORD_PROPERTIES),
      propertyName,
    );
    for (const tag of collectStaticSchemas(context, property, propertyPath))
      hostTagTypes = intersectAllowedTypes(
        hostTagTypes,
        readAllowedTypes(tag.schema, tag.schemaPath, context.options),
      );
  }
  return { hostTypes, hostTagTypes };
};
