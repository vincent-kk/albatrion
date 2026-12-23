/** The caller's input is being installed: a written row starts over and a hidden address keeps what it is given. */
export const PHASE_INPUT = 0;
/** Rules write: protected values stay, and a value for a hidden address is void unless its field appears with nothing. */
export const PHASE_REACTION = 1;
/** Appearing fields take their values: an array brings its rows as their originals. */
export const PHASE_ENTRY = 2;
