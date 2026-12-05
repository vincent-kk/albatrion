import type { FlagAttempt } from './FlagAttempt';

/** Flag calls from one occurrence and the visible live prefix at its invocation. */
export interface FlagOccurrence {
  readonly attempts: readonly FlagAttempt[];
  readonly liveEnd: number;
}
