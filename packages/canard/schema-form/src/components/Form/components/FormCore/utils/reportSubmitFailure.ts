import type { Optional } from '@aileron/declare';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import type { FormErrorService } from '@/schema-form/providers/FormErrorContext';
import {
  FORM_ERROR_LEVEL_ERROR,
  FORM_ERROR_ORIGIN_SUBMIT,
} from '@/schema-form/constants/formError';

/** Report caller-owned degraded failures and retain handler exceptions in their rejection. */
export const reportSubmitFailure = (
  reporter: Optional<FormErrorService>,
  error: unknown,
  native: boolean,
): void => {
  if (
    reporter &&
    error instanceof SchemaFormError &&
    error.code === FormErrorCode.SubmitWhileDegraded
  ) {
    try {
      reporter.report({
        level: FORM_ERROR_LEVEL_ERROR,
        code: error.code,
        message: error.message,
        details: error.details,
        error,
        origin: FORM_ERROR_ORIGIN_SUBMIT,
      });
    } catch (handlerError) {
      throw new SchemaFormError(
        FormErrorCode.MultipleErrors,
        'Submit failure and error handler failure',
        { errors: [error, handlerError] },
      );
    }
  } else if (native) reporter?.capture(error, FORM_ERROR_ORIGIN_SUBMIT);
};
