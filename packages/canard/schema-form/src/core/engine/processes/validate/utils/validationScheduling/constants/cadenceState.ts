/** Cadence phase and action when no frame observation or validation run is pending. */
export const CADENCE_PHASE_IDLE = 'idle';

/** Cadence phase observing host frames after a run before returning to idle. */
export const CADENCE_PHASE_WATCH = 'watch';

/** Cadence phase and action carrying a queued request to the next host frame. */
export const CADENCE_PHASE_CARRY = 'carry';

/** Cadence phase using a macrotask fallback when animation frames cannot be scheduled. */
export const CADENCE_PHASE_FALLBACK = 'fallback';

/** Cadence decision action triggering an immediate macrotask validation run. */
export const CADENCE_ACTION_RUN = 'run';
