import {
  FORM_ERROR_LEVEL_ERROR,
  FORM_ERROR_ORIGIN_VALIDATE,
} from '@/schema-form/constants/formError';

import { JSONSchemaError, SchemaFormError } from '../../../../../../errors';
import type { FieldNodeRuntime } from '../../../../structures/record';
import { bundleChainErrors } from './bundleChainErrors';
import { createFormErrorRecord } from './createFormErrorRecord';
import { deliverChainRecords } from './deliverChainRecords';
import { readFormErrorCode } from './readFormErrorCode';

/**
 * Deliver the failure of an explicitly requested validation to the error handlers; its caller receives it by rejection.
 * @param runtime - Tree whose error reporter receives the record; nothing happens without a consumer
 * @param failure - Failure of the validator's compilation or run
 * @throws The failure together with the error handlers' own failures, when there are any
 */
export const deliverValidationFailure = <Self>(
  runtime: FieldNodeRuntime<Self>,
  failure: unknown,
): void => {
  if (!runtime.errorReporter?.hasConsumer()) return;
  const details =
    failure instanceof SchemaFormError || failure instanceof JSONSchemaError
      ? failure.details
      : undefined;
  const record = createFormErrorRecord(
    true,
    readFormErrorCode(failure),
    FORM_ERROR_LEVEL_ERROR,
    () => (failure instanceof Error ? failure.message : String(failure)),
    {
      error: failure,
      ...(details ? { details } : {}),
      origin: FORM_ERROR_ORIGIN_VALIDATE,
    },
  );
  const handlerErrors = deliverChainRecords(
    runtime,
    record ? [record] : [],
    failure,
    true,
    FORM_ERROR_ORIGIN_VALIDATE,
  );
  if (handlerErrors.length)
    throw bundleChainErrors([failure, ...handlerErrors]);
};
