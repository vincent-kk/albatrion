import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_KEYWORD_ALL_OF,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { AnalysisContext } from '../../../types/analysis';
import type { BlueprintSchema } from '../../../../../structures/blueprint';
import { statesCondition } from '../../../utils/analyze/statesCondition';
import { resolveReference } from './resolveReference';

/**
 * Collect a slot's static conjunction, cutting reference cycles within the slot.
 * @param context - Authored root and analysis dependencies
 * @param schema - Current schema declaration
 * @param schemaPath - Authored location of the declaration
 * @param visiting - Locations on this fragment expansion path
 * @param cycle - Optional observer of a reference or allOf path re-entry
 * @returns Ordered schema locations: body, reference target, ungated allOf
 */
export const collectStaticSchemas = (
  context: AnalysisContext,
  schema: BlueprintSchema,
  schemaPath: string,
  visiting: readonly string[] = EMPTY_ARRAY,
  cycle?: { isFound: boolean },
): { schema: BlueprintSchema; schemaPath: string }[] => {
  if (visiting.includes(schemaPath)) {
    if (cycle) cycle.isFound = true;
    return [];
  }
  const result = [{ schema, schemaPath }];
  if (typeof schema === 'boolean') return result;
  const stack = [...visiting, schemaPath];
  if (typeof schema.$ref === 'string') {
    const target = resolveReference(context, schema.$ref, schemaPath);
    result.push(
      ...collectStaticSchemas(
        context,
        target.schema,
        target.schemaPath,
        stack,
        cycle,
      ),
    );
  }

  if (isArray(schema.allOf)) {
    const allOfSchemas = schema.allOf;
    for (let index = 0, count = allOfSchemas.length; index < count; index++) {
      if (!(index in allOfSchemas)) continue;
      const part = allOfSchemas[index];

      const controls =
        typeof part === 'object' && part !== null ? part.controls : undefined;
      if (!statesCondition(controls?.active))
        result.push(
          ...collectStaticSchemas(
            context,
            part,
            appendSegment(appendSegment(schemaPath, SCHEMA_KEYWORD_ALL_OF), index),
            stack,
            cycle,
          ),
        );
    }
  }
  return result;
};
