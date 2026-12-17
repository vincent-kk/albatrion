import { FORM_ERROR_LEVEL_WARNING } from '@/schema-form/constants/formError';


import { FormWarningCode } from '../../../../../../errors';
import type { PendingFormErrorRecord } from '../../../../../../errors';
import { VALIDATOR_MISSING_WARNING_MESSAGE } from '../../constants/validationWarning';
import { queueWarningRecord } from '../../../../structures/record';
import type { FieldNodeRecord } from '../../../../structures/record';
import { settleFieldNodeMount } from '../../../calculate';
import { ValidationMode } from '../../../../foundations/types/state';
import { WriteOption } from '../../../../foundations/types/value';
import { captureChainError } from '../chain/captureChainError';
import { exitFailedFieldNodeChain } from '../chain/exitFailedFieldNodeChain';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { restoreAdoptedExternalErrors } from '../chain/restoreAdoptedExternalErrors';
import { queueConditionalSchemaWarning } from '../report/queueConditionalSchemaWarning';
import { startFieldNodeLoad } from './utils/startFieldNodeLoad';

/** Shared mount settings for a load that validates immediately. */
const NO_MOUNT_SETTINGS: { deferValidation?: boolean } = {};

/**
 * Commit the first form source through the same entry boundary as later writes.
 * @param root - Unloaded form root
 * @param value - Initial source, defaulting to the retained snapshot
 * @param option - Automatic-write selection for this load
 * @param settings - Whether the binding will request validation after commit
 * @returns Nothing; committed events are delivered before returning
 */
export const dispatchMount = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  value: unknown = root.runtime.loadSnapshot,
  option: WriteOption = WriteOption.Overwrite,
  settings: { deferValidation?: boolean } = NO_MOUNT_SETTINGS,
): void => {
  if (!startFieldNodeLoad(root, settings)) return;
  try {
    try {
      settleFieldNodeMount(root, value, option);
    } catch (error) {
      captureChainError(root.runtime, error);
    } finally {
      try {
        restoreAdoptedExternalErrors(root);
      } catch (error) {
        captureChainError(root.runtime, error);
      }
      root.runtime.adoptedExternalErrors = undefined;
      const runtime = root.runtime;
      if (
        runtime.errorReporter?.hasConsumer() &&
        !runtime.validator &&
        runtime.validationMode !== ValidationMode.None &&
        !runtime.warningKeys?.has(FormWarningCode.ValidatorMissing)
      ) {
        (runtime.warningKeys ??= new Set()).add(
          FormWarningCode.ValidatorMissing,
        );
        const record: PendingFormErrorRecord = {
          level: FORM_ERROR_LEVEL_WARNING,
          code: FormWarningCode.ValidatorMissing,
          message: VALIDATOR_MISSING_WARNING_MESSAGE,
        };
        queueWarningRecord(runtime, FormWarningCode.ValidatorMissing, record);
      }
      queueConditionalSchemaWarning(root);
    }
  } catch (error) {
    root.runtime.validationLoadStamp = root.runtime.validationStamp ?? 0;
    exitFailedFieldNodeChain(root, error);
  }
  root.runtime.validationLoadStamp = root.runtime.validationStamp ?? 0;
  exitFieldNodeChain(root);
};
