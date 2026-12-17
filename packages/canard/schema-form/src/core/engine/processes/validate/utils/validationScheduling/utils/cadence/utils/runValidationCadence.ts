import type { Fn } from '@aileron/declare';

import {
  CADENCE_PHASE_IDLE,
  CADENCE_PHASE_WATCH,
} from '../../../constants/cadenceState';
import type { ValidationCadenceState } from '../../../../../../../foundations/types/validationCadence';
import { scheduleValidationCadenceFrame } from './scheduleValidationCadenceFrame';

/** Start work with a new request baseline, then own only the required watch frame.
 * @param state - Active lifetime whose work is ready to start.
 * @param onFrame - Creator-owned frame continuation.
 * @param onRun - Creator-owned run continuation.
 * @param fallback - Whether the host cannot continue observing frames.
 * @returns Nothing; callback failures propagate through the host task. */
export const runValidationCadence = (
  state: ValidationCadenceState,
  onFrame: Fn,
  onRun: Fn<[fallback: boolean]>,
  fallback: boolean,
): void => {
  if (state.isCancelled) return;
  state.cancelPending = undefined;
  const startedAt = state.now();
  state.isRequested = false;
  state.phase = fallback ? CADENCE_PHASE_IDLE : CADENCE_PHASE_WATCH;
  try {
    if (state.run()) state.lastRun = startedAt;
  } finally {
    if (!state.isCancelled && state.phase === CADENCE_PHASE_WATCH)
      scheduleValidationCadenceFrame(state, onFrame, onRun);
  }
};
