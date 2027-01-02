import {
  VALIDATION_FAILURE_CODE_KEY,
} from '@/schema-form/core/engine/foundations/constants/validationDestination';

import { FormErrorCode } from '../../../../../../errors';
import type { FieldNodeRecord } from '../../../../structures/record';
import { failValidationCompile } from './failValidationCompile';

/**
 * Handle the failure of a validation nobody awaits: a schema that cannot be compiled ends validation for this load,
 * any other failure is reported and later requests run again.
 * @param node - Occurrence whose validation failed
 * @param failure - What the validator's preparation or run threw
 */
export const failAutomaticValidation = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  failure: unknown,
): void => {
  if (
    failure !== null &&
    typeof failure === 'object' &&
    VALIDATION_FAILURE_CODE_KEY in failure &&
    failure.code === FormErrorCode.ValidatorCompileFailed
  )
    failValidationCompile(node, failure);
  else node.rootNode.runtime.reportValidationFailure?.(failure);
};
