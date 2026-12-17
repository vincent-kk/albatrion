import { FORM_ERROR_ORIGIN_LOAD } from '@/schema-form/constants/formError';

import type { FieldNodeRecord } from '../../../../structures/record';
import { settleFieldNodeFormReset } from '../../../calculate';
import { WriteOption } from '../../../../foundations/types/value';
import { settleFieldNodeValidation } from '../../../validate';
import { captureChainError } from '../chain/captureChainError';
import { enterFieldNodeChain } from '../chain/enterFieldNodeChain';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { clearWarningKeys } from '../report/clearWarningKeys';
import { clearFieldNodeFormErrors } from './utils/clearFieldNodeFormErrors';

/** Shared reset settings for core loads that request validation at chain end. */
const NO_RESET_SETTINGS: { deferValidation?: boolean } = {};

/**
 * Start a new form load lifetime with a replacement root source.
 * @param root - Live form root
 * @param value - Required replacement load snapshot; undefined clears the source
 * @param option - Automatic-write selection for this load
 * @param settings - Whether the binding owns the load-validation slot
 * @returns Nothing; the outer entry delivers the load
 */
export const dispatchResetForm = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  value: unknown,
  option: WriteOption = WriteOption.Overwrite,
  settings: { deferValidation?: boolean } = NO_RESET_SETTINGS,
): void => {
  if (!enterFieldNodeChain(root, FORM_ERROR_ORIGIN_LOAD)) return;
  clearWarningKeys(root.runtime);
  root.runtime.isValidationUnavailable = false;
  root.runtime.isValidationCompileReported = false;
  root.runtime.validationStamp = (root.runtime.validationStamp ?? 0) + 1;
  root.runtime.shouldDeferLoadValidation = settings.deferValidation === true;
  if (settings.deferValidation) {
    root.runtime.validationPendingTargets = undefined;
    settleFieldNodeValidation(root);
  }
  if (!settings.deferValidation)
    (root.runtime.validationTargets ??= new Set()).add(root);
  try {
    clearFieldNodeFormErrors(root);
    settleFieldNodeFormReset(root, value, option);
  } catch (error) {
    captureChainError(root.runtime, error);
  } finally {
    root.runtime.validationLoadStamp = root.runtime.validationStamp ?? 0;
    exitFieldNodeChain(root);
  }
};
