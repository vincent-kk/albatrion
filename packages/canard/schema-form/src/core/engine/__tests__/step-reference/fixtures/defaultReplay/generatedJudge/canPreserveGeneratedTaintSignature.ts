import type { runDefaultReplay } from '../runDefaultReplay';
import type { ReplayScene } from '../types';
import { readGeneratedFailureSignature } from './readGeneratedFailureSignature';
import type { GeneratedReplayMismatch } from './readGeneratedReplayChecks';

/**
 * Reject a shrink candidate when its current taint run already disproves the target crossing or context signature.
 * @param scene - Proposed reduction of a generated replay
 * @param target - First failing comparison of the original replay
 * @param signature - Exact signature to preserve
 * @param run - Optional current bundle with the replay taint observer
 * @returns Whether to run the full shrink comparison on the candidate
 */
export function canPreserveGeneratedTaintSignature(
  scene: ReplayScene, target: GeneratedReplayMismatch, signature: string, run?: typeof runDefaultReplay,
): boolean {
  const { channel } = target;
  const reading = channel.endsWith('internal object crossings') ? 'taint'
    : channel.endsWith('caller context identity') ? 'contextMismatches' : undefined;
  if (!run || !reading) return true;
  const observed = run(scene, undefined, { taint: true })[reading];
  return !!observed?.length && readGeneratedFailureSignature({ channel, actual: observed, expected: [] }) === signature;
}
