import type { Fn } from '@aileron/declare';

import { CADENCE_PHASE_IDLE } from '../../constants/cadenceState';
import type {
  ValidationCadence,
  ValidationCadenceState,
} from '../../../../../../foundations/types/validationCadence';
import { cancelValidationCadence } from './utils/cancelValidationCadence';
import { observeValidationCadenceFrame } from './utils/observeValidationCadenceFrame';
import { requestValidationCadence } from './utils/requestValidationCadence';
import { runValidationCadence } from './utils/runValidationCadence';

/**
 * Create the leading, carry, capped and trailing timing lifetime for automatic work.
 * @param run - Callback invoked after a selected frame; no domain values are inspected.
 * @param now - Caller-provided monotone clock in milliseconds.
 * @returns Every-request recording and permanent cancellation functions.
 */
export const createValidationCadence = (
  run: Fn<[], boolean>,
  now: Fn<[], number>,
): ValidationCadence => {
  const state: ValidationCadenceState = {
    run,
    now,
    phase: CADENCE_PHASE_IDLE,
    isRequested: false,
    isCancelled: false,
  };
  const onFrame = () => observeValidationCadenceFrame(state, onFrame, onRun);
  const onRun = (fallback: boolean) =>
    runValidationCadence(state, onFrame, onRun, fallback);
  return {
    request: () => requestValidationCadence(state, onRun),
    cancel: () => cancelValidationCadence(state),
  };
};
