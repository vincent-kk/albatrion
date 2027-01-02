import type { FieldNodeRecord } from '../../../../structures/record';
import { isFieldNodeValidationLifetimeCurrent } from '../read/isFieldNodeValidationLifetimeCurrent';
import { settleFieldNodeValidation } from './settleFieldNodeValidation';

/** Disable validation and report one compile failure for the current load.
 * @param node - Occurrence sharing the failed load's runtime.
 * @param failure - Whole-schema compilation failure to deliver through the installed reporter.
 * @returns Nothing; pending validation settles even when a prior failure was reported. */
export const failValidationCompile = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  failure: unknown,
): void => {
  const root = node.rootNode;
  const runtime = root.runtime;
  const epoch = runtime.validationEpoch;
  runtime.isValidationUnavailable = true;
  settleFieldNodeValidation(node);
  if (
    !isFieldNodeValidationLifetimeCurrent(root, epoch) ||
    runtime.isValidationCompileReported
  )
    return;
  runtime.isValidationCompileReported = true;
  runtime.reportValidationFailure?.(failure);
};
