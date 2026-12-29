import type { BlueprintSchema } from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import { readSchemaObject } from '../../../../utils/analyze/readSchemaObject';
import { statesCondition } from '../../../../utils/analyze/statesCondition';
import { resolveReference } from '../resolveReference';

/**
 * Tell whether a piece applies only under a condition: its own `active`, or one of a schema that its chain of references passes.
 * Such a condition holds for all that stands beside each reference as well (`collectReferenceGates`).
 * @param context - Resolves the references.
 * @param piece - The piece.
 * @param schemaPath - Its authored location.
 */
export const isConditionalPiece = (
  context: AnalysisContext,
  piece: BlueprintSchema,
  schemaPath: string,
): boolean => {
  const passed: string[] = [];
  let at: Pick<ReturnType<typeof resolveReference>, 'schema' | 'schemaPath'> = {
    schema: piece,
    schemaPath,
  };
  while (!passed.includes(at.schemaPath)) {
    const { controls, $ref } = readSchemaObject(at.schema);
    if (statesCondition(controls?.active)) return true;
    if (typeof $ref !== 'string') return false;
    passed.push(at.schemaPath);
    at = resolveReference(context, $ref, at.schemaPath);
  }
  return false;
};
