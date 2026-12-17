import {
  FORM_ERROR_LEVEL_WARNING,
  FORM_ERROR_ORIGIN_LOAD,
} from '@/schema-form/constants/formError';

import {
  CHAIN_OCCURRENCE_RECORD,
} from '@/schema-form/core/engine/foundations/constants/chain';

import { FormWarningCode } from '../../../../../../errors';
import type { PendingFormErrorRecord } from '../../../../../../errors';
import { VALIDATOR_MISSING_WARNING_MESSAGE } from '../../constants/validationWarning';
import type { FieldNodeRecord } from '../../../../structures/record';
import { settleFieldNodeMount } from '../../../calculate';
import { ValidationMode } from '../../../../foundations/types/state';
import { WriteOption } from '../../../../foundations/types/value';
import { captureChainError } from '../chain/captureChainError';
import { enterFieldNodeChain } from '../chain/enterFieldNodeChain';
import { exitFailedFieldNodeChain } from '../chain/exitFailedFieldNodeChain';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { restoreAdoptedExternalErrors } from '../chain/restoreAdoptedExternalErrors';
import { clearWarningKeys } from '../report/clearWarningKeys';
import { queueConditionalSchemaWarning } from '../report/queueConditionalSchemaWarning';

/** Annotates the lazily created `pendingWarningRecords`; an argument-less `new Map()` would be `Map<any, any>`. */
type PendingWarningRecords = Map<string, PendingFormErrorRecord>;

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
  if (!enterFieldNodeChain(root, FORM_ERROR_ORIGIN_LOAD)) return;
  clearWarningKeys(root.runtime);
  root.runtime.isValidationUnavailable = false;
  root.runtime.isValidationCompileReported = false;
  root.runtime.validationStamp = (root.runtime.validationStamp ?? 0) + 1;
  root.runtime.shouldDeferLoadValidation = settings.deferValidation === true;
  if (!settings.deferValidation)
    (root.runtime.validationTargets ??= new Set()).add(root);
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
        const records: PendingWarningRecords =
          (runtime.pendingWarningRecords ??= new Map());
        records.set(FormWarningCode.ValidatorMissing, record);
        runtime.chainOccurrences?.push({ kind: CHAIN_OCCURRENCE_RECORD, record });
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
