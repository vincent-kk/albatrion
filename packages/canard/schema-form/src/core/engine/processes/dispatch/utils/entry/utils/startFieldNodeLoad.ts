import { FORM_ERROR_ORIGIN_LOAD } from '@/schema-form/constants/formError';

import type { FieldNodeRecord } from '../../../../../structures/record';
import { enterFieldNodeChain } from '../../chain/enterFieldNodeChain';
import { clearWarningKeys } from '../../report/clearWarningKeys';

/**
 * Enter the chain of a whole-form load and start its warning and validation lifetime.
 * @param root - Live form root
 * @param settings - Whether the binding requests validation itself; otherwise the whole form is owed at chain end
 * @returns Whether the load entered; a refused load changes nothing
 */
export const startFieldNodeLoad = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  settings: { deferValidation?: boolean },
): boolean => {
  if (!enterFieldNodeChain(root, FORM_ERROR_ORIGIN_LOAD)) return false;
  clearWarningKeys(root.runtime);
  root.runtime.isValidationUnavailable = false;
  root.runtime.isValidationCompileReported = false;
  root.runtime.validationStamp = (root.runtime.validationStamp ?? 0) + 1;
  root.runtime.shouldDeferLoadValidation = settings.deferValidation === true;
  if (!settings.deferValidation)
    (root.runtime.validationTargets ??= new Set()).add(root);
  return true;
};
