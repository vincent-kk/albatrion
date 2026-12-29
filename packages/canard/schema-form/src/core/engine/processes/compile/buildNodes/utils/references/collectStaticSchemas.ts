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
 * Collect a slot's static conjunction, each authored location once: every reader intersects what the parts state, so a part
 * that comes by a second way adds nothing. Written out for each way, a chain of definitions that each take the next one twice
 * would double the list with every definition.
 * @param context - Authored root and analysis dependencies
 * @param schema - Current schema declaration
 * @param schemaPath - Authored location of the declaration
 * @param cycle - Optional observer of a reference or allOf path re-entry
 * @param isLeftOut - Tells which `allOf` pieces are conditional; by default those that state an `active` themselves
 * @returns Ordered schema locations: body, reference target, ungated allOf
 */
export const collectStaticSchemas = (
  context: AnalysisContext,
  schema: BlueprintSchema,
  schemaPath: string,
  cycle?: { isFound: boolean },
  isLeftOut: PieceQuestion = statesOwnCondition,
): { schema: BlueprintSchema; schemaPath: string }[] => {
  const result: ReturnType<typeof collectStaticSchemas> = [];
  /** Whether the walk is still inside a location it has met. */
  const isInside = new Map<string, boolean>();
  const visit = (part: BlueprintSchema, path: string): void => {
    const known = isInside.get(path);
    if (known && cycle) cycle.isFound = true;
    if (known !== undefined) return;
    isInside.set(path, true);
    result.push({ schema: part, schemaPath: path });
    if (typeof part !== 'boolean') visitParts(part, path);
    isInside.set(path, false);
  };
  const visitParts = (
    { $ref, allOf }: Exclude<BlueprintSchema, boolean>,
    path: string,
  ): void => {
    if (typeof $ref === 'string') {
      const target = resolveReference(context, $ref, path);
      visit(target.schema, target.schemaPath);
    }
    if (!isArray(allOf)) return;
    for (let index = 0, count = allOf.length; index < count; index++) {
      if (!(index in allOf)) continue;
      const partPath = appendSegment(
        appendSegment(path, SCHEMA_KEYWORD_ALL_OF),
        index,
      );
      if (!isLeftOut(context, allOf[index], partPath))
        visit(allOf[index], partPath);
    }
  };
  visit(schema, schemaPath);
  return result;
};
