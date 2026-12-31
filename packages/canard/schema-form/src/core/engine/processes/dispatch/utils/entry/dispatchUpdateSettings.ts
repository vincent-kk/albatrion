import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { Fn } from '@aileron/declare';

import type { FieldNodeRecord } from '../../../../structures/record';
import { ValidationMode } from '../../../../foundations/types/state';
import {
  releaseFieldNodeRevealHistory,
  routeValidationIssues,
  transitionFieldNodeValidation,
} from '../../../validate';
import { deliverValidationWave } from '../chain/deliverValidationWave';

/**
 * Commit the validation mode and display policy without rebuilding or settling values.
 * @param root - Current root; an open chain defers the latest settings until it closes.
 * @param settings - Raw validation mode, with an optional opaque display policy.
 * @param onModeChange - Binding callback that replaces its shared load/activation slot after application.
 * @returns Nothing; None clears validator issues through the existing error event channel.
 */
export const dispatchUpdateSettings = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  settings: Pick<Self['runtime'], 'validationMode'> & {
    errorVisibility?: unknown;
  },
  onModeChange?: Fn,
): void => {
  if (root.isDisposed) return;
  const runtime = root.runtime;
  if (
    runtime.entryDepth ||
    runtime.chainRoot ||
    runtime.chainErrors ||
    runtime.isFlushingQueuedEvents ||
    runtime.isReportingErrors
  ) {
    runtime.applyPendingSettings = () =>
      dispatchUpdateSettings(root, settings, onModeChange);
    return;
  }
  const policy = hasOwnProperty(settings, 'errorVisibility')
    ? settings.errorVisibility
    : runtime.revealPolicy?.value;
  if (!transitionFieldNodeValidation(root, settings.validationMode, policy))
    return;
  const epoch = runtime.validationEpoch;
  if (settings.validationMode === ValidationMode.None) {
    if (
      runtime.validationErrors?.size ||
      runtime.unboundValidationErrors?.size ||
      runtime.routedValidationErrors?.length ||
      runtime.effectiveValidationErrors?.length
    )
      routeValidationIssues([root], EMPTY_ARRAY);
    runtime.validationResult = undefined;
    runtime.validatedPaths = undefined;
  }
  onModeChange?.();
  releaseFieldNodeRevealHistory(root);
  if (
    runtime.validationEpoch === epoch &&
    settings.validationMode === ValidationMode.None
  )
    deliverValidationWave(root, EMPTY_ARRAY, runtime.commitNumber ?? 0);
};
