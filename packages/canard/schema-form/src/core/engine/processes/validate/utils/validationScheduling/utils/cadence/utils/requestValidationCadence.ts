import { scheduleCancelableMacrotask } from '@winglet/common-utils/scheduler';

import type { Fn } from '@aileron/declare';

import {
  CADENCE_PHASE_FALLBACK,
  CADENCE_PHASE_IDLE,
} from '../../../constants/cadenceState';
import type { ValidationCadenceState } from '../../../../../../../foundations/types/validationCadence';
import { canScheduleValidationFrame } from '../../frames/canScheduleValidationFrame';
import { scheduleAfterValidationFrame } from '../../frames/scheduleAfterValidationFrame';

/** Record a request and start an idle cadence or replace a hidden-host frame wait.
 * @param state - Creator-owned timing state receiving one new request.
 * @returns Nothing; retains at most one pending slot or observation. */
export const requestValidationCadence = (
  state: ValidationCadenceState,
  onRun: Fn<[fallback: boolean]>,
): void => {
  if (state.isCancelled) return;
  state.isRequested = true;
  if (!canScheduleValidationFrame()) {
    if (state.phase === CADENCE_PHASE_FALLBACK) return;
    state.cancelPending?.();
    state.phase = CADENCE_PHASE_FALLBACK;
    state.cancelPending = scheduleCancelableMacrotask(() => onRun(true));
  } else if (state.phase === CADENCE_PHASE_IDLE) {
    state.phase = 'leading';
    state.cancelPending = scheduleAfterValidationFrame((fallback) =>
      onRun(fallback),
    );
  }
};
