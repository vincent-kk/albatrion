
/** Operations that leave stored sources which are not live, with their count, by scene. */
export const STORED_NOT_LIVE: Readonly<Record<string, readonly string[]>> = {
  'facts x7 the gate on the defaulted child': ['load: 1', '2 /p/x <- 0: 1'],
  'scene 2 middle property gated off and on': ['1 /on <- false: 1'],
};
