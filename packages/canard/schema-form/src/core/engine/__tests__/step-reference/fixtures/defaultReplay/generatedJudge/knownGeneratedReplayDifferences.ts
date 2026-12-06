import { seed85ReplayDifference } from './differences/seed85ReplayDifference';
import type { GeneratedReplayDifference } from './readGeneratedReplayDifferences';

/** Exact, readable differences of valid generated scenes still awaiting resolution. */
export const knownGeneratedReplayDifferences: Readonly<Record<string, readonly GeneratedReplayDifference[]>> = {
  'warm-85': seed85ReplayDifference,
};
