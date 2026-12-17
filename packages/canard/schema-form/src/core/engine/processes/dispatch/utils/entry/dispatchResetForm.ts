
import type { FieldNodeRecord } from '../../../../structures/record';
import { settleFieldNodeFormReset } from '../../../calculate';
import { WriteOption } from '../../../../foundations/types/value';
import { settleFieldNodeValidation } from '../../../validate';
import { captureChainError } from '../chain/captureChainError';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { clearFieldNodeFormErrors } from './utils/clearFieldNodeFormErrors';
import { startFieldNodeLoad } from './utils/startFieldNodeLoad';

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
  if (!startFieldNodeLoad(root, settings)) return;
  if (settings.deferValidation) {
    root.runtime.validationPendingTargets = undefined;
    settleFieldNodeValidation(root);
  }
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
