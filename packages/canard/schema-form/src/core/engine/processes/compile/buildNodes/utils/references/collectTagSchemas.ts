import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { BlueprintSchema } from '../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../types/analysis';
import { collectStaticSchemas } from './collectStaticSchemas';
import { isConditionalPiece } from './collectTagSchemas/isConditionalPiece';

/**
 * Collect the static conjunction that the values of a tag are read from: the body, what it refers to, and the `allOf` pieces that
 * always apply. A piece narrows the tag only while it applies, so one with a condition anywhere on its chain of references is
 * left out.
 * @param context - Authored root and analysis dependencies
 * @param schema - A host, a branch, or the tag property of either
 * @param schemaPath - Authored location of the declaration
 * @returns Ordered schema locations: body, reference target, `allOf`
 */
export const collectTagSchemas = (
  context: AnalysisContext,
  schema: BlueprintSchema,
  schemaPath: string,
): ReturnType<typeof collectStaticSchemas> =>
  collectStaticSchemas(
    context,
    schema,
    schemaPath,
    EMPTY_ARRAY,
    undefined,
    isConditionalPiece,
  );
