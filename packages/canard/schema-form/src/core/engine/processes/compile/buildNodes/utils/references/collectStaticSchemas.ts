import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_KEYWORD_ALL_OF,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { AnalysisContext } from '../../../types/analysis';
import type { BlueprintSchema } from '../../../../../structures/blueprint';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { statesCondition } from '../../../utils/analyze/statesCondition';
import { resolveReference } from './resolveReference';

/** Asks an `allOf` piece whether it applies only under a condition. */
type PieceQuestion = (
  context: AnalysisContext,
  piece: BlueprintSchema,
  schemaPath: string,
) => boolean;

/** Tell whether a piece states an `active` itself. */
const statesOwnCondition: PieceQuestion = (_context, piece) =>
  statesCondition(readSchemaObject(piece).controls?.active);

/**
 * Collect a slot's static conjunction, cutting reference cycles within the slot.
 * @param context - Authored root and analysis dependencies
 * @param schema - Current schema declaration
 * @param schemaPath - Authored location of the declaration
 * @param visiting - Locations on this fragment expansion path
 * @param cycle - Optional observer of a reference or allOf path re-entry
 * @param isLeftOut - Tells which `allOf` pieces are conditional; by default those that state an `active` themselves
 * @returns Ordered schema locations: body, reference target, ungated allOf
 */
export const collectStaticSchemas = (
  context: AnalysisContext,
  schema: BlueprintSchema,
  schemaPath: string,
  visiting: readonly string[] = EMPTY_ARRAY,
  cycle?: { isFound: boolean },
  isLeftOut: PieceQuestion = statesOwnCondition,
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
        isLeftOut,
      ),
    );
  }

  if (isArray(schema.allOf)) {
    const allOfSchemas = schema.allOf;
    for (let index = 0, count = allOfSchemas.length; index < count; index++) {
      if (!(index in allOfSchemas)) continue;
      const part = allOfSchemas[index];

      const partPath = appendSegment(
        appendSegment(schemaPath, SCHEMA_KEYWORD_ALL_OF),
        index,
      );
      if (!isLeftOut(context, part, partPath))
        result.push(
          ...collectStaticSchemas(
            context,
            part,
            partPath,
            stack,
            cycle,
            isLeftOut,
          ),
        );
    }
  }
  return result;
};
