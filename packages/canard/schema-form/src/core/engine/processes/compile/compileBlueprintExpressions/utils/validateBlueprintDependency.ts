import {
  PointerOperator,
  hasPointerOperator,
} from '@/schema-form/helpers/jsonPointer';

import { FormErrorCode } from '../../../../../../errors';
import type { AnalysisContext } from '../../types/analysis';
import { throwBlueprintError } from '../../utils/diagnostics/throwBlueprintError';

/**
 * Validate an authored dependency path.
 * @param context - Invocation-owned diagnostic options
 * @param path - Authored watch or compiled expression dependency
 * @param schemaPath - Authored control location used for errors
 * @returns Nothing; invalid paths throw a schema error
 */
export const validateBlueprintDependency = (
  context: AnalysisContext,
  path: unknown,
  schemaPath: string,
): void => {
  if (
    typeof path !== 'string' ||
    hasPointerOperator(path, PointerOperator.Wildcard)
  )
    throwBlueprintError(
      FormErrorCode.ObservedValues,
      schemaPath,
      {
        path,
        guidance:
          'Dependencies must be strings without wildcard path segments.',
      },
      context.options,
    );
};
