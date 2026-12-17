import {
  CADENCE_ACTION_RUN,
  CADENCE_PHASE_CARRY,
  CADENCE_PHASE_IDLE,
  CADENCE_PHASE_WATCH,
} from '../../../constants/cadenceState';
import { VALIDATION_CADENCE_CAP_MS } from '../../constants';

/** Choose one observation transition without inspecting domain or host state.
 * @param phase - Current observation phase.
 * @param isRequested - Whether a request arrived since the preceding baseline.
 * @param elapsed - Milliseconds since the last started run.
 * @returns The next frame-loop action. */
export const decideValidationCadence = (
  phase: typeof CADENCE_PHASE_WATCH | typeof CADENCE_PHASE_CARRY,
  isRequested: boolean,
  elapsed: number,
):
  | typeof CADENCE_PHASE_IDLE
  | typeof CADENCE_PHASE_CARRY
  | typeof CADENCE_ACTION_RUN => {
  if (phase === CADENCE_PHASE_WATCH && !isRequested) return CADENCE_PHASE_IDLE;
  if (
    elapsed >= VALIDATION_CADENCE_CAP_MS ||
    (phase === CADENCE_PHASE_CARRY && !isRequested)
  )
    return CADENCE_ACTION_RUN;
  return CADENCE_PHASE_CARRY;
};
