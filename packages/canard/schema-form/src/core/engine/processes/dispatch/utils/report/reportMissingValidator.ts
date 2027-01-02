import {
  FORM_ERROR_LEVEL_WARNING,
  FORM_ERROR_ORIGIN_VALIDATE,
} from '@/schema-form/constants/formError';

import { FormWarningCode } from '../../../../../../errors';
import { VALIDATOR_MISSING_WARNING_MESSAGE } from '../../constants/validationWarning';
import type { FieldNodeRecord } from '../../../../structures/record';
import { flushFieldNodeSettings } from '../chain/flushFieldNodeSettings';
import { deliverChainRecords } from './deliverChainRecords';

/**
 * Report first activation of a guard-free tree built with validation disabled.
 * @param root - Current root whose existing warning keys prevent repeated mode-toggle reports.
 * @returns Nothing; handler failures reach the host sink, and settings a handler changed apply after the delivery.
 */
export const reportMissingValidator = <Self extends FieldNodeRecord<Self>>(
  root: Self,
): void => {
  const runtime = root.runtime;
  if (
    runtime.validator ||
    !runtime.errorReporter?.hasConsumer() ||
    runtime.warningKeys?.has(FormWarningCode.ValidatorMissing)
  )
    return;
  (runtime.warningKeys ??= new Set()).add(FormWarningCode.ValidatorMissing);
  deliverChainRecords(
    runtime,
    [
      {
        level: FORM_ERROR_LEVEL_WARNING,
        code: FormWarningCode.ValidatorMissing,
        message: VALIDATOR_MISSING_WARNING_MESSAGE,
      },
    ],
    undefined,
    false,
    FORM_ERROR_ORIGIN_VALIDATE,
  );
  flushFieldNodeSettings(runtime);
};
