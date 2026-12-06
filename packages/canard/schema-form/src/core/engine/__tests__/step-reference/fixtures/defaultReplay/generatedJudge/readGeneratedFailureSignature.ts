import type { TaintCrossing } from '../createTaintJudge';
import type { GeneratedReplayMismatch } from './readGeneratedReplayChecks';

/**
 * Identify the observation to preserve while reducing a replay.
 * @param mismatch - One failed comparison from the existing replay assertions
 * @returns Channel and, for a taint crossing, its exact holder and originating property
 */
export function readGeneratedFailureSignature({ channel, actual }: GeneratedReplayMismatch): string {
  if (channel.endsWith('internal object crossings')) {
    const [first] = actual as readonly TaintCrossing[];
    return channel + ' ' + first.holder + ' ' + first.origin.replace(/^step \d+ /, '');
  }
  return channel.replace(/ at capture -?\d+$/, '');
}
