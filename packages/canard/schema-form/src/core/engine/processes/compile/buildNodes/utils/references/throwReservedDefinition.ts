import { FormErrorCode } from '../../../../../../../errors';
import type { ReferenceContext } from '../../../types/analysis';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';

/**
 * Report a reference to a definition whose address reads back as another one: `%2E` is how the name `.` is spelled there.
 * @param context - Analysis options controlling diagnostic handling.
 * @param reference - Authored reference string.
 * @param schemaPath - Canonical pointer of the reference holder.
 * @param name - The name on the way, exactly `%2A`, `%2E`, `%2E%2E` or `%40`.
 * @returns Never; the target cannot be told from its neighbor.
 */
export const throwReservedDefinition = (
  context: ReferenceContext,
  reference: string,
  schemaPath: string,
  name: string,
): never =>
  throwBlueprintError(
    FormErrorCode.ReservedPropertyName,
    schemaPath,
    {
      reference,
      definition: name,
      guidance: `Definition name "${name}" is not supported in a reference: its path reads back as a reserved operator name. Rename the definition.`,
    },
    context.options,
  );
