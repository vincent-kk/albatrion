import { scheduleCancelableMacrotask } from '@winglet/common-utils/scheduler';

import type { Fn } from '@aileron/declare';

import {
  CADENCE_PHASE_IDLE,
  CADENCE_PHASE_WATCH,
} from '../../../constants/cadenceState';
import type { ValidationCadenceState } from '../../../../../../../foundations/types/validationCadence';
import { canScheduleValidationFrame } from '../../frames/canScheduleValidationFrame';
import { queueValidationFrame } from '../../frames/queueValidationFrame';

/** Observe the next host frame, or finish outstanding work when frames stop.
 * @param state - Active watch or carry phase with no pending host handle.
 * @returns Nothing; one frame or fallback now owns the next transition. */
export const scheduleValidationCadenceFrame = (
  state: ValidationCadenceState,
  onFrame: Fn,
  onRun: Fn<[fallback: boolean]>,
): void => {
  if (!canScheduleValidationFrame()) {
    if (state.phase === CADENCE_PHASE_WATCH && !state.isRequested) {
      state.phase = CADENCE_PHASE_IDLE;
      return;
    }
    state.cancelPending = scheduleCancelableMacrotask(() => onRun(true));
    return;
  }
  state.cancelPending = queueValidationFrame(onFrame, () => {
    state.cancelPending = undefined;
    if (state.phase === CADENCE_PHASE_WATCH && !state.isRequested)
      state.phase = CADENCE_PHASE_IDLE;
    else onRun(true);
  });
};
