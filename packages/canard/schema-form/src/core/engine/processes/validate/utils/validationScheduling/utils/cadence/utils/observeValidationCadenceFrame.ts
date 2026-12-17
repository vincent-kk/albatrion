import { scheduleCancelableMacrotask } from '@winglet/common-utils/scheduler';

import type { Fn } from '@aileron/declare';

import {
  CADENCE_ACTION_RUN,
  CADENCE_PHASE_CARRY,
  CADENCE_PHASE_IDLE,
  CADENCE_PHASE_WATCH,
} from '../../../constants/cadenceState';
import type { ValidationCadenceState } from '../../../../../../../foundations/types/validationCadence';
import { decideValidationCadence } from './decideValidationCadence';
import { scheduleValidationCadenceFrame } from './scheduleValidationCadenceFrame';

/** Advance one frame using only timing state and creator-owned continuations.
 * @param state - Active cadence state.
 * @param onFrame - Creator-owned frame continuation.
 * @param onRun - Creator-owned work continuation.
 * @returns Nothing; schedules or releases the next host handle. */
export const observeValidationCadenceFrame = (
  state: ValidationCadenceState,
  onFrame: Fn,
  onRun: Fn<[fallback: boolean]>,
): void => {
  if (state.isCancelled) return;
  state.cancelPending = undefined;
  const action = decideValidationCadence(
    state.phase === CADENCE_PHASE_WATCH
      ? CADENCE_PHASE_WATCH
      : CADENCE_PHASE_CARRY,
    state.isRequested,
    state.lastRun === undefined ? Infinity : state.now() - state.lastRun,
  );
  if (action === CADENCE_PHASE_IDLE) {
    state.phase = CADENCE_PHASE_IDLE;
    return;
  }
  if (action === CADENCE_ACTION_RUN) {
    state.phase = 'running';
    state.cancelPending = scheduleCancelableMacrotask(() => onRun(false));
    return;
  }
  state.phase = CADENCE_PHASE_CARRY;
  state.isRequested = false;
  scheduleValidationCadenceFrame(state, onFrame, onRun);
};
