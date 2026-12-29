import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { FormErrorCode } from '../../../../../../../../errors';

import type { AnalysisContext } from '../../../../types/analysis';
import { throwBlueprintError } from '../../../../utils/diagnostics/throwBlueprintError';

/** Joins the definitions of a circle in the order they bring each other. */
const STEP = ' > ';

/**
 * Refuse a definition that comes back to the field it is being written out for. Whatever conditions stand between, it would
 * consist of itself. A property or a row between begins a field of its own, so recursion through data never comes here.
 * @param context - Construction state with the diagnostic options
 * @param visiting - Authored positions being expanded at the field, the outermost first
 * @param schemaPath - The one of them that is reached again
 * @throws CIRCULAR_FRAGMENT at the position that leads back, with the definitions of the circle
 */
export function throwCircularFragment(
  context: AnalysisContext,
  visiting: readonly string[],
  schemaPath: string,
): never {
  const circle = visiting
    .slice(visiting.indexOf(schemaPath))
    .concat(schemaPath)
    // A fragment is a step inside the definition before it.
    .filter(
      (path, index, paths) =>
        index === 0 || !path.startsWith(appendSegment(paths[index - 1], '')),
    );
  return throwBlueprintError(
    FormErrorCode.CircularFragment,
    visiting.at(-1)!,
    {
      circle,
      guidance: `${circle.join(STEP)} are fragments of each other at one field. State what they share in a definition of its own that refers to none of them, or put a property or a list between.`,
    },
    context.options,
  );
}
