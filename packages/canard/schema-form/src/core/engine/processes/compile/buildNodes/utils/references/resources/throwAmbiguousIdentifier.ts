import { FormErrorCode } from '../../../../../../../../errors';
import type { ReferenceContext } from '../../../../types/analysis';
import type {
  AmbiguousResourceIdentifier,
} from '../../../../../../structures/blueprint';
import { throwBlueprintError } from '../../../../utils/diagnostics/throwBlueprintError';

/**
 * Report the two objects that make an identifier unusable for a followed reference.
 * @param context - Analysis options controlling diagnostic handling.
 * @param collision - The conflicting registrations of the resource address.
 * @returns Never; the reference can bind differently in the validator.
 */
export const throwAmbiguousIdentifier = (
  context: ReferenceContext,
  { identifier, schemaPath, previousSchemaPath }: AmbiguousResourceIdentifier,
): never =>
  throwBlueprintError(
    FormErrorCode.UnknownJsonSchema,
    schemaPath,
    {
      identifier,
      previousSchemaPath,
      guidance: `The resource identifier "${identifier}" is also registered at ${previousSchemaPath}.`,
    },
    context.options,
  );
